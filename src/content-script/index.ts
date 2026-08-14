import { collectTargets } from '../engine/collector';
import { predictControls, applyConfirmedFills } from '../engine/fill';
import { traverseDocumentForFields } from '../engine/traversal';
import { performFullPageScan } from '../engine/scanner';
import type { RuntimeMessage } from '../shared/messages';
import type { ProfileRecord } from '../shared/types';

function ensureResponse<T>(payload: T) {
  return { ok: true, data: payload };
}

// Global undo stack
let undoStack: Array<{ fieldId: string; previousValue: any }> = [];

let cachedTargets: Array<{ fieldId: string; context: any; control: any }> = [];
let stopWatchingDynamicFields: (() => void) | undefined;

function watchForDynamicFields() {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let knownFieldIds = new Set(collectTargets().map((target) => target.fieldId));

  const observer = new MutationObserver(() => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      const newTargets = collectTargets();
      const newlyDiscovered = newTargets.filter((target) => !knownFieldIds.has(target.fieldId));
      knownFieldIds = new Set(newTargets.map((target) => target.fieldId));
      if (newlyDiscovered.length > 0) {
        // Preserve the manual-confirmation guarantee: conditional fields are
        // announced, never silently filled.
        window.dispatchEvent(new CustomEvent('ua:fields-discovered', { detail: { count: newlyDiscovered.length } }));
        void chrome.runtime.sendMessage({ type: 'DYNAMIC_FIELDS_AVAILABLE', count: newlyDiscovered.length });
      }
    }, 500); // 500ms debounce
  });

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

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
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
      console.log('[Universal Autofill] SCAN_AND_PREDICT triggered.');
      try {
        console.log('[Universal Autofill] Calling performFullPageScan()...');
        cachedTargets = await performFullPageScan();
        console.log('[Universal Autofill] performFullPageScan() completed successfully. Found targets:', cachedTargets.length);
      } catch (err) {
        console.warn('[Universal Autofill] performFullPageScan failed, falling back to traverseDocumentForFields:', err);
        await traverseDocumentForFields();
        cachedTargets = collectTargets();
      }
      const plannedFills = predictControls(cachedTargets, message.profile);
      console.log('[Universal Autofill] PredictControls output:', plannedFills);
      sendResponse(ensureResponse({ plannedFills }));
      return;
    }

    if (message.type === 'APPLY_CONFIRMED_FILLS') {
      // Re-collect targets just in case the DOM mutated between preview and apply
      const currentTargets = collectTargets();
    const newUndoStack = await applyConfirmedFills(message.fills, currentTargets);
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

// For E2E testing with Playwright: allow triggering via window.postMessage
window.addEventListener('message', async (event) => {
  if (event.data?.type === 'APPLY_AUTOFILL') {
    let targets;
    try {
      targets = await performFullPageScan();
    } catch (err) {
      console.warn('[Universal Autofill] performFullPageScan failed in E2E trigger, falling back:', err);
      await traverseDocumentForFields();
      targets = collectTargets();
    }
    const consumedFields = new Map<string, number>();
    const plannedFills = predictControls(targets, event.data.profile, consumedFields);
    const fillsToApply = plannedFills.filter(f => f.value != null).map(f => ({ fieldId: f.fieldId, value: f.value! }));
    await applyConfirmedFills(fillsToApply, targets);
    window.postMessage({ type: 'AUTOFILL_RESULTS', results: plannedFills }, '*');
  }
});
