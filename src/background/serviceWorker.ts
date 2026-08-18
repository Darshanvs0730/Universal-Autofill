import { buildAutofillSession } from '../engine/fill';
import type { RuntimeMessage, RuntimeResponse } from '../shared/messages';
import { getProfile, saveProfile, saveSession } from '../storage';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'universal-autofill',
    title: 'Universal Autofill',
    contexts: ['page'],
  });
});

// Keyboard shortcut: Ctrl+Shift+A (or Cmd+Shift+A on Mac)
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'trigger-autofill') return;
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_AND_PREDICT' });
  } catch {
    // Content script may not be injected yet — try injecting
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ['assets/content.js'],
      });
      await new Promise(r => setTimeout(r, 100));
      await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_AND_PREDICT' });
    } catch {}
  }
});

async function runAutofill(tabId: number) {
  const profile = await getProfile();
  if (!profile) {
    throw new Error('No profile configured');
  }

  let response;
  try {
    response = await chrome.tabs.sendMessage(tabId, { type: 'APPLY_AUTOFILL', profile });
  } catch (err) {
    // If receiving end does not exist, inject the script manually and retry
    if (err instanceof Error && err.message.includes('Receiving end does not exist')) {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ['assets/content.js'],
      });
      // Small delay to let the injected script initialize
      await new Promise(r => setTimeout(r, 100));
      response = await chrome.tabs.sendMessage(tabId, { type: 'APPLY_AUTOFILL', profile });
    } else {
      throw err;
    }
  }

  if (!response?.ok) {
    throw new Error(response?.error ?? 'Failed to apply autofill');
  }

  const results = response.data;
  const session = buildAutofillSession(`tab:${tabId}`, results);
  await saveSession(session);

  return session;
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  void (async () => {
    try {
      if (message.type === 'PING') {
        const response: RuntimeResponse = { ok: true, data: 'pong' };
        sendResponse(response);
        return;
      }

      if (message.type === 'DYNAMIC_FIELDS_AVAILABLE') {
        const tabId = _sender.tab?.id;
        if (tabId != null) {
          await chrome.action.setBadgeText({ text: '+', tabId });
          await chrome.action.setBadgeBackgroundColor({ color: '#2563eb', tabId });
        }
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'GET_PROFILE') {
        const profile = await getProfile();
        const response: RuntimeResponse = { ok: true, data: profile };
        sendResponse(response);
        return;
      }

      if (message.type === 'SAVE_PROFILE') {
        await saveProfile(message.profile);
        const response: RuntimeResponse = { ok: true };
        sendResponse(response);
        return;
      }

      if (message.type === 'SCAN_AND_PREDICT') {
        const profile = await getProfile();
        if (!profile) {
          throw new Error('No profile configured');
        }
        
        let tabId;
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs.length > 0 && tabs[0].id) {
          tabId = tabs[0].id;
        } else {
          throw new Error('No active tab found');
        }

        // 1. Ensure content scripts are injected everywhere
        try {
          await chrome.tabs.sendMessage(tabId, { type: 'PING' });
        } catch (err) {
          if (err instanceof Error && err.message.includes('Receiving end does not exist')) {
            await chrome.scripting.executeScript({
              target: { tabId, allFrames: true },
              files: ['assets/content.js'],
            });
            await new Promise(r => setTimeout(r, 100));
          }
        }

        // 2. Query all frames
        const frames = await chrome.webNavigation.getAllFrames({ tabId }) ?? [];
        let allPlannedFills: any[] = [];
        
        for (const frame of frames) {
          try {
            const res = await chrome.tabs.sendMessage(tabId, { type: 'SCAN_AND_PREDICT', profile }, { frameId: frame.frameId });
            if (res?.ok && res.data?.plannedFills) {
              allPlannedFills.push(...res.data.plannedFills);
            }
          } catch (e) {
            // ignore inaccessible frames
          }
        }
        
        if (allPlannedFills.length > 0) {
          const reviewCount = allPlannedFills.filter((f: any) => f.band === 'review' && !f.isUserEdited).length;
          if (reviewCount > 0) {
            chrome.action.setBadgeText({ text: String(reviewCount), tabId });
            chrome.action.setBadgeBackgroundColor({ color: '#f59e0b', tabId });
          } else {
            chrome.action.setBadgeText({ text: '', tabId });
          }
          
          const draftResults = allPlannedFills.map(f => ({
             fieldId: f.fieldId,
             outcome: 'VERIFIED_SUCCESS' as const,
             band: f.band,
             prediction: f.prediction,
             isUserEdited: f.isUserEdited
          }));
          const session = buildAutofillSession(`tab:${tabId}`, draftResults);
          await saveSession(session);
        }

        const response: RuntimeResponse = { ok: true, data: { plannedFills: allPlannedFills } };
        sendResponse(response);
        return;
      }

      if (message.type === 'APPLY_CONFIRMED_FILLS') {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs.length > 0 && tabs[0].id) {
          const tabId = tabs[0].id;
          const frames = await chrome.webNavigation.getAllFrames({ tabId }) ?? [];
          const allResults: any[] = [];
          for (const frame of frames) {
            try {
              const res = await chrome.tabs.sendMessage(tabId, message, { frameId: frame.frameId });
              if (res?.ok && res.data?.results) {
                allResults.push(...res.data.results);
              }
            } catch (e) {}
          }
          
          // Save the completed session so the Review Panel in Options can show it
          const session = buildAutofillSession(`tab:${tabId}`, allResults);
          await saveSession(session);
          
          sendResponse({ ok: true, data: { results: allResults } });
        } else {
          throw new Error('No active tab found');
        }
        return;
      }

      if (message.type === 'UNDO_LAST_FILL') {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs.length > 0 && tabs[0].id) {
          const tabId = tabs[0].id;
          const frames = await chrome.webNavigation.getAllFrames({ tabId }) ?? [];
          for (const frame of frames) {
            try {
              await chrome.tabs.sendMessage(tabId, message, { frameId: frame.frameId });
            } catch (e) {}
          }
          sendResponse({ ok: true });
        } else {
          throw new Error('No active tab found');
        }
        return;
      }

      if (message.type === 'SESSION_COMPLETE') {
        await saveSession(message.session);
        const response: RuntimeResponse = { ok: true };
        sendResponse(response);
        return;
      }

      const response: RuntimeResponse = { ok: false, error: 'Unsupported message' };
      sendResponse(response);
    } catch (error) {
      const response: RuntimeResponse = { ok: false, error: error instanceof Error ? error.message : 'Unknown error' };
      sendResponse(response);
    }
  })();

  return true;
});

// Port Architecture for streaming events
const popupPorts = new Set<chrome.runtime.Port>();
const contentPorts = new Set<chrome.runtime.Port>();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'ua-popup') {
    popupPorts.add(port);
    port.onDisconnect.addListener(() => popupPorts.delete(port));
  } else if (port.name === 'ua-content') {
    contentPorts.add(port);
    port.onMessage.addListener((msg) => {
      if (msg.type === 'FIELD_STATE_CHANGE') {
        for (const p of popupPorts) {
          try { p.postMessage(msg); } catch (e) { popupPorts.delete(p); }
        }
      }
    });
    port.onDisconnect.addListener(() => contentPorts.delete(port));
  }
});
