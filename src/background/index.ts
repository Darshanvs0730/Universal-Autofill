import type { RuntimeMessage, RuntimeResponse } from '../shared/messages';
import {
  getProfile, saveProfile,
  getActiveProfileId, setActiveProfileId,
  getProfileMetas, saveProfileMeta, deleteProfileMeta,
  getProfiles, saveProfileForId, deleteProfileForId,
  getItem, setItem, getSessions, saveSession,
  createEmptyProfile, getProfileById,
} from '../storage';
import type { ProfileRecord } from '../shared/types';

function ensureResponse<T>(payload: T): RuntimeResponse<T> {
  return { ok: true, data: payload };
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  // ── Profile management ─────────────────────────────────────
  if (message.type === 'GET_PROFILE') {
    // PROFILE BUG FIX: previously read the RAW item with getItem(), which returns the
    // ENCRYPTED envelope string, not a ProfileRecord — meaning this handler never served
    // real stored data (and could never hydrate correctly either). Use the validated,
    // decrypt+hydrate path so stored values always win and structure is preserved.
    getActiveProfileId().then(async (activeId) => {
      if (activeId) {
        const entry = await getProfileById(activeId);
        sendResponse(ensureResponse(entry ?? createEmptyProfile()));
      } else {
        sendResponse(ensureResponse(createEmptyProfile()));
      }
    }).catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'SAVE_PROFILE') {
    getActiveProfileId().then(async (activeId) => {
      const id = activeId || crypto.randomUUID();
      const profile = { ...message.profile, id };
      saveProfileForId(id, profile)
        .then(() => {
          if (!activeId) void setActiveProfileId(id);
          sendResponse(ensureResponse(true));
        })
        .catch((err) => sendResponse({ ok: false, error: err.message }));
    }).catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'GET_PROFILES') {
    Promise.all([getProfileMetas(), getProfiles()])
      .then(([metas, profiles]) => sendResponse(ensureResponse({ metas, profiles })))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'GET_ACTIVE_PROFILE') {
    getActiveProfileId()
      .then((id) => sendResponse(ensureResponse(id)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'SET_ACTIVE_PROFILE') {
    setActiveProfileId(message.id)
      .then(() => sendResponse(ensureResponse(true)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'CREATE_PROFILE') {
    // PROFILE BUG FIX: new profiles start EMPTY. createEmptyProfile() used to seed a
    // full demo person; if any code re-introduces demo content there, this invariant
    // breaks the test suite (src/storage/profileLifecycle.test.ts) before release.
    const id = crypto.randomUUID();
    const empty = createEmptyProfile();
    saveProfileForId(id, empty)
      .then(() => setActiveProfileId(id))
      .then(() => sendResponse(ensureResponse({ id, name: message.name || empty.fullName })))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'DELETE_PROFILE') {
    deleteProfileForId(message.id)
      .then(() => sendResponse(ensureResponse(true)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'RENAME_PROFILE') {
    getProfiles()
      .then((profiles) => {
        const p = profiles.find((pr) => pr.id === message.id);
        if (p) {
          p.fullName = message.name;
          return saveProfileForId(message.id, p);
        }
      })
      .then(() => sendResponse(ensureResponse(true)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  // ── History ─────────────────────────────────────────────────
  if (message.type === 'GET_HISTORY') {
    getSessions()
      .then((sessions) => sendResponse(ensureResponse(sessions)))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  // ── Custom aliases ──────────────────────────────────────────
  if (message.type === 'GET_ALIASES') {
    getItem<any[]>('customAliases')
      .then((data) => sendResponse(ensureResponse(data ?? [])))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'SAVE_ALIAS') {
    getItem<any[]>('customAliases').then((existing) => {
      const aliases = existing ?? [];
      const idx = aliases.findIndex((a: any) => a.from === message.alias.from);
      if (idx >= 0) aliases[idx] = message.alias;
      else aliases.push(message.alias);
      setItem('customAliases', aliases)
        .then(() => sendResponse(ensureResponse(true)))
        .catch((err) => sendResponse({ ok: false, error: err.message }));
    });
    return true;
  }

  if (message.type === 'DELETE_ALIAS') {
    getItem<any[]>('customAliases').then((existing) => {
      const aliases = (existing ?? []).filter((a: any) => a.from !== message.from);
      setItem('customAliases', aliases)
        .then(() => sendResponse(ensureResponse(true)))
        .catch((err) => sendResponse({ ok: false, error: err.message }));
    });
    return true;
  }

  // ── Keyboard shortcut trigger ──────────────────────────────
  if (message.type === 'TRIGGER_AUTOFILL') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) { sendResponse({ ok: false, error: 'No active tab' }); return; }
      chrome.tabs.sendMessage(tabId, { type: 'SCAN_AND_PREDICT' }, (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse(response);
        }
      });
    });
    return true;
  }

  // ── Core autofill flow ──────────────────────────────────────
  if (message.type === 'SCAN_AND_PREDICT') {
    // Same hydration rule as GET_PROFILE: decrypt + stored-wins merge, never raw reads.
    getActiveProfileId().then(async (activeId) => {
      let profile: ProfileRecord;
      if (activeId) {
        const entry = await getProfileById(activeId);
        profile = entry ?? createEmptyProfile();
      } else {
        profile = createEmptyProfile();
      }
      if (!profile.fullName?.trim() || !profile.email?.trim() || !profile.phone?.trim()) {
        sendResponse({ ok: false, error: 'Profile not ready — add name, email, and phone first.' });
        return;
      }

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tabId = tabs[0]?.id;
        if (!tabId) { sendResponse({ ok: false, error: 'No active tab' }); return; }
        chrome.tabs.sendMessage(tabId, { type: 'SCAN_AND_PREDICT', profile }, (response) => {
          if (chrome.runtime.lastError) {
            sendResponse({ ok: false, error: chrome.runtime.lastError.message });
          } else {
            if (response?.ok && response.data?.plannedFills) {
              const reviewCount = response.data.plannedFills.filter((f: any) => f.band === 'review' && !f.isUserEdited).length;
              if (reviewCount > 0) {
                chrome.action.setBadgeText({ text: String(reviewCount), tabId });
                chrome.action.setBadgeBackgroundColor({ color: '#B8860B', tabId });
              } else {
                chrome.action.setBadgeText({ text: '', tabId });
              }
            }
            sendResponse(response);
          }
        });
      });
    }).catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === 'APPLY_CONFIRMED_FILLS') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) { sendResponse({ ok: false, error: 'No active tab' }); return; }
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
      if (!tabId) { sendResponse({ ok: false, error: 'No active tab' }); return; }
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

  sendResponse({ ok: false, error: 'Unsupported message' });
  return false;
});
