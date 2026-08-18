import { collectTargets } from '../engine/collector';
import { predictControls, applyConfirmedFills } from '../engine/fill';
import { traverseDocumentForFields } from '../engine/traversal';
import { performFullPageScan } from '../engine/scanner';
import { validateProfileRecord } from '../shared/types';
import { PipelineObserver } from '../engine/inspector';
import type { RuntimeMessage } from '../shared/messages';
import type { ProfileRecord, ExtractedQuestion } from '../shared/types';
import type { ControlTarget } from '../engine/controls';

console.log('[Universal Autofill] Top level content script loaded!');

export function getDeveloperMode(): Promise<boolean> {
  console.log('[Universal Autofill] Content script injected and running!');
  return new Promise((resolve) => {
    const _chrome = typeof chrome !== 'undefined' ? chrome : (globalThis as any).chrome;
    if (!_chrome?.storage?.local?.get) {
      resolve(false);
      return;
    }
    _chrome.storage.local.get('developerMode', (res: any) => resolve(!!res.developerMode));
  });
}

export async function isAutofillBridgeMessageAllowed(event: MessageEvent): Promise<boolean> {
  if (event.origin !== window.location.origin) return false;
  return await getDeveloperMode();
}

export async function getInspectorTracesPayload() {
  const isDev = await getDeveloperMode();
  if (!isDev) return { traces: [] };
  return { traces: PipelineObserver.getAllTraces() };
}

function ensureResponse<T>(payload: T) {
  return { ok: true, data: payload };
}

// Global undo stack
let undoStack: Array<{ fieldId: string; previousValue: any; outcome: string }> = [];

let cachedTargets: Array<{ fieldId: string; context: ExtractedQuestion; control: ControlTarget }> = [];
let stopWatchingDynamicFields: (() => void) | undefined;
let port: chrome.runtime.Port | null = null;

export function isSelfInducedMutation(mutations: MutationRecord[]): boolean {
  return mutations.every((record) => {
    if (record.type === 'attributes') {
      return record.attributeName === 'class' || record.attributeName === 'style' || record.attributeName?.startsWith('data-ua-');
    }
    if (record.type === 'childList') {
      const touched = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
      return touched.every((node) => {
        if (!(node instanceof HTMLElement)) return true; // text nodes etc. carry no fields
        if (node.matches('input, select, textarea, [role="checkbox"], [role="radio"], [role="combobox"]')) return false;
        return node.querySelector('input, select, textarea, [role="checkbox"], [role="radio"], [role="combobox"]') === null;
      });
    }
    return true;
  });
}

function watchForDynamicFields() {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let knownFieldIds = new Set(collectTargets().map((target) => target.fieldId));

  const observer = new MutationObserver((records) => {
    // Guard against self-induced churn: our own class/outline/data-ua-* changes (and DOM
    // reshuffles that don't introduce a form control) must NOT trigger a new discovery.
    if (isSelfInducedMutation(records)) return;

    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      const newTargets = collectTargets();
      const newlyDiscovered = newTargets.filter((target) => !knownFieldIds.has(target.fieldId));
      knownFieldIds = new Set(newTargets.map((target) => target.fieldId));
      if (newlyDiscovered.length > 0) {
        // Preserve the manual-confirmation guarantee: conditional fields are
        // announced, never silently filled.
        window.dispatchEvent(new CustomEvent('ua:fields-discovered', { detail: { count: newlyDiscovered.length } }));
        // sendMessage can reject (context invalidated / no receiver) → unhandled rejection.
        void chrome.runtime.sendMessage({ type: 'DYNAMIC_FIELDS_AVAILABLE', count: newlyDiscovered.length }).catch(() => {});
      }
    }, 500); // 500ms debounce
  });

  // Only watch childList/subtree structure. We deliberately do NOT observe attributes here:
  // combined with the self-induced guard above, this prevents our own class/outline changes
  // (and animations / class toggles from the page) from re-triggering discovery.
  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}

// Phase 2 Closeout (Part 2): Protect user intent by tracking manual edits.
document.addEventListener('input', (e) => {
  if (e.target instanceof HTMLElement && e.isTrusted) {
    e.target.dataset.uaEdited = 'true';
  }
}, { capture: true });

document.addEventListener('change', (e) => {
  if (e.target instanceof HTMLElement && e.isTrusted) {
    e.target.dataset.uaEdited = 'true';
  }
}, { capture: true });

(globalThis as any).chrome?.runtime?.onMessage?.addListener?.((message: RuntimeMessage, _sender: unknown, sendResponse: (response?: any) => void) => {
  void (async () => {
    if (message.type === 'SCAN_PAGE') {
      let targets;
      try {
        targets = await performFullPageScan();
      } catch (err) {
        console.warn('[Universal Autofill] performFullPageScan failed, falling back to traverseDocumentForFields:', err);
        await traverseDocumentForFields();
        targets = collectTargets();
      }
      sendResponse(ensureResponse(targets));
      return;
    }

    if (message.type === 'SCAN_AND_PREDICT') {

      try {

        cachedTargets = await performFullPageScan();

      } catch (err) {
        console.warn('[Universal Autofill] performFullPageScan failed, falling back to traverseDocumentForFields:', err);
        await traverseDocumentForFields();
        cachedTargets = collectTargets();
      }
      const plannedFills = predictControls(cachedTargets, message.profile);

      sendResponse(ensureResponse({ plannedFills }));
      return;
    }

    if (message.type === 'APPLY_CONFIRMED_FILLS') {
      const currentTargets = collectTargets();
      const mergedTargets = currentTargets.slice();
      if (cachedTargets.length > 0) {
        const currentIds = new Set(currentTargets.map((t) => t.fieldId));
        for (const cached of cachedTargets) {
          if (!currentIds.has(cached.fieldId) && cached.control?.element?.isConnected !== false) {
            mergedTargets.push(cached);
          }
        }
      }
      const newUndoStack = await applyConfirmedFills(message.fills, mergedTargets, (fillState) => {
        try {
          if (!port) {
            port = chrome.runtime.connect({ name: 'ua-content' });
            port.onDisconnect.addListener(() => { port = null; });
          }
          port.postMessage({ type: 'FIELD_STATE_CHANGE', fill: fillState });
        } catch (e) {
          port = null;
        }
      });
      undoStack = newUndoStack; // Save for undo
      stopWatchingDynamicFields?.();
      stopWatchingDynamicFields = watchForDynamicFields();
      sendResponse(ensureResponse({ ok: true, results: newUndoStack }));
      return;
    }

    if (message.type === 'UNDO_LAST_FILL') {
      const currentTargets = collectTargets();
      for (const item of undoStack) {
        const target = currentTargets.find(t => t.fieldId === item.fieldId);
        if (target) {
           const el = target.control.element as HTMLInputElement;
           try {
             if (target.control.kind === 'checkbox' || target.control.kind === 'radio') {
               el.checked = item.previousValue;
             } else {
               el.value = item.previousValue;
             }
             el.dispatchEvent(new Event('input', { bubbles: true }));
             el.dispatchEvent(new Event('change', { bubbles: true }));
             
             // Clear internal state markers so the field is treated as untouched again
             el.classList.remove('ua-auto-fill');
             el.classList.remove('ua-manual-fill');
             el.classList.remove('ua-review-fill');
             el.style.outline = '';
             delete el.dataset.uaEdited;
           } catch (e) {
             console.warn('Undo failed for field', item.fieldId, e);
           }
        }
      }
      undoStack = [];
      sendResponse(ensureResponse({ ok: true }));
      return;
    }

    sendResponse({ ok: false, error: 'Unsupported content-script message' });
  })();

  return true;
});

// SECURITY: the E2E/Playwright Autofill bridge.
//
// This window-level message listener can fill forms with an attacker supplied profile, so
// it must NEVER accept cross-origin messages or act without Developer Mode. The gates are:
//   1. event.origin must match the page origin (same origin ONLY).
//   2. Developer Mode must be enabled in the extension settings.
// Both gates are enforced in isAutofillBridgeMessageAllowed() BEFORE any scan or fill runs.
window.addEventListener('message', async (event) => {
  if (event.data?.type !== 'APPLY_AUTOFILL') return;

  if (!(await isAutofillBridgeMessageAllowed(event))) {
    console.warn('[Universal Autofill] APPLY_AUTOFILL rejected: cross-origin or developer mode off.');
    return;
  }

  let targets;
  try {
    targets = await performFullPageScan();
  } catch (err) {
    console.warn('[Universal Autofill] performFullPageScan failed in E2E trigger, falling back:', err);
    await traverseDocumentForFields();
    targets = collectTargets();
  }
  const validatedProfile = validateProfileRecord(event.data.profile);
  if (!validatedProfile) {

    return;
  }
  const consumedFields = new Map<string, number>();
  const plannedFills = predictControls(targets, validatedProfile, consumedFields);
  const fillsToApply = plannedFills.filter(f => f.value != null).map(f => ({ fieldId: f.fieldId, value: f.value! }));
  await applyConfirmedFills(fillsToApply, targets, () => {});

  // SECURITY: deliver results ONLY to the same origin — never the wildcard '*',
  // which would hand the filled-in PII to any origin that holds a reference to this window.
  window.postMessage({ type: 'AUTOFILL_RESULTS', results: plannedFills }, window.location.origin);
});
