import type { RuntimeMessage, RuntimeResponse } from '../shared/messages';
import { getProfile, saveProfile } from '../storage';

function ensureResponse<T>(payload: T): RuntimeResponse<T> {
  return { ok: true, data: payload };
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type === 'GET_PROFILE') {
    getProfile()
      .then((profile) => sendResponse(ensureResponse(profile)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true; // Keep channel open for async response
  }

  if (message.type === 'SAVE_PROFILE') {
    saveProfile(message.profile)
      .then(() => sendResponse(ensureResponse(true)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'SCAN_AND_PREDICT') {
    getProfile()
      .then((profile) => {
        if (!profile) throw new Error('No profile found.');
        
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const tabId = tabs[0]?.id;
          if (!tabId) {
             sendResponse({ ok: false, error: 'No active tab' });
             return;
          }
          chrome.tabs.sendMessage(tabId, { type: 'SCAN_AND_PREDICT', profile }, (response) => {
            if (chrome.runtime.lastError) {
               sendResponse({ ok: false, error: chrome.runtime.lastError.message });
            } else {
               // Update badge count with review fields
               if (response?.ok && response.data?.plannedFills) {
                 const reviewCount = response.data.plannedFills.filter((f: any) => f.band === 'review' && !f.isUserEdited).length;
                 if (reviewCount > 0) {
                   chrome.action.setBadgeText({ text: String(reviewCount), tabId });
                   chrome.action.setBadgeBackgroundColor({ color: '#f59e0b', tabId });
                 } else {
                   chrome.action.setBadgeText({ text: '', tabId });
                 }
               }
               sendResponse(response);
            }
          });
        });
      })
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'APPLY_CONFIRMED_FILLS') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) {
         sendResponse({ ok: false, error: 'No active tab' });
         return;
      }
      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (chrome.runtime.lastError) {
           sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        } else {
           sendResponse(response);
        }
      });
    });
    return true;
  }

  if (message.type === 'UNDO_LAST_FILL') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) {
         sendResponse({ ok: false, error: 'No active tab' });
         return;
      }
      chrome.tabs.sendMessage(tabId, { type: 'UNDO_LAST_FILL' }, (response) => {
        if (chrome.runtime.lastError) {
           sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        } else {
           sendResponse(response);
        }
      });
    });
    return true;
  }

  return false;
});
