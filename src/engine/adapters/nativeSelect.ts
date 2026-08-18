import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';
import { verifyDOMState } from '../verification';

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

function isVisibleElement(el: HTMLElement): boolean {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false;
  // jsdom has no layout: getClientRects/offset metrics are all zero. Treat that as visible
  // (mirrors the collector's jsdom guard) so tests exercise the native path; in a real
  // browser a truly hidden element always fails getClientRects() below.
  if (el.getClientRects().length === 0 && el.offsetHeight === 0 && el.offsetWidth === 0) return true;
  return el.getClientRects().length > 0;
}

function visibleContainerText(el: HTMLElement): string {
  // The rendered label a user reads for a custom dropdown lives in the field wrapper,
  // NOT in the hidden <select>. Walk up a few levels collecting the display text.
  let container: HTMLElement | null = el.parentElement;
  for (let i = 0; i < 3 && container; i++) {
    if (container.classList?.contains('field') || container.matches('[class*="form"] .field, .question, [role="group"]')) break;
    container = container.parentElement;
  }
  const root = container ?? el.parentElement;
  return root?.textContent?.trim() ?? '';
}

/**
 * Find the custom UI trigger that opens the overlay for a hidden/native-but-styled select.
 */
function findCustomTrigger(el: HTMLSelectElement): HTMLElement | null {
  if (el.previousElementSibling instanceof HTMLElement && isVisibleElement(el.previousElementSibling)) {
    return el.previousElementSibling;
  }
  if (el.nextElementSibling instanceof HTMLElement && isVisibleElement(el.nextElementSibling)) {
    return el.nextElementSibling;
  }
  if (el.parentElement instanceof HTMLElement && isVisibleElement(el.parentElement)) {
    return el.parentElement;
  }
  return null;
}

function dispatchFullMouseSequence(target: HTMLElement) {
  const rect = target.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  const win = target.ownerDocument.defaultView;
  const PointerCtor = win?.PointerEvent;
  const pointer = (type: string) => (PointerCtor ? new PointerCtor(type, init) : new MouseEvent(type, init));
  target.dispatchEvent(pointer('pointerdown'));
  target.dispatchEvent(new MouseEvent('mousedown', init));
  target.click();
  target.dispatchEvent(new MouseEvent('mouseup', init));
  target.dispatchEvent(pointer('pointerup'));
}

/**
 * Locate the overlay container most likely to hold the rendered options of a hidden native
 * select, WITHOUT scanning the whole document first. Order:
 *   1. The custom trigger's own subtree (options are commonly rendered inside the wrapper)
 *   2. Any open listbox/popup/dropdown containers in the document (ARIA + common class names)
 *   3. null → caller falls back to the full document (legacy behaviour)
 */
function findOptionContainers(doc: Document, contextElement: HTMLElement): HTMLElement[] {
  const containers: HTMLElement[] = [];

  const trigger = findCustomTrigger(contextElement as HTMLSelectElement);
  if (trigger) containers.push(trigger);

  const overlayLike = Array.from(
    doc.querySelectorAll(
      '[role="listbox"], [role="menu"], .select-popup, [class*="listbox"], [class*="popup"], [class*="dropdown-menu"]'
    )
  ).filter((n): n is HTMLElement => n instanceof HTMLElement && !containerContainsAnyOf(n, containers));

  containers.push(...overlayLike);
  return containers;
}

function containerContainsAnyOf(container: HTMLElement, list: HTMLElement[]): boolean {
  return list.some((existing) => existing === container || container.contains(existing));
}

/**
 * Poll the DOM for a visible option label matching `targetText` and click it.
 * Returns a promise that resolves true when the option was clicked, false on timeout.
 * This lets adapters await the interaction instead of fire-and-forgetting (which is how
 * the dropdown "looked filled but never completed" failure happened).
 *
 * PERF: instead of `querySelectorAll('*')` over the whole document every 80ms, the scan is
 * scoped to the most likely option containers (see findOptionContainers) and only expands
 * to the document when none exist. Each candidate's text is normalized ONCE per attempt
 * (previously twice: once for === and once for .includes).
 */
export function waitForOptionSelection(
  doc: Document,
  targetText: string,
  contextElement: HTMLElement,
  timeoutMs = 2000,
  intervalMs = 80
): Promise<boolean> {
  const start = Date.now();
  const wanted = normalize(targetText);
  if (!wanted) return Promise.resolve(false);

  // Decide the scan scope ONCE up front: scoped containers if any exist, otherwise the
  // full document (correctness preserved for frameworks that portal options elsewhere).
  const containers = findOptionContainers(doc, contextElement);
  const scopedRoots: (HTMLElement | Document)[] = containers.length > 0 ? containers : [doc];

  return new Promise((resolve) => {
    const attempt = () => {
      let clicked = false;

      outer: for (const root of scopedRoots) {
        const all = Array.from((root as Element | Document).querySelectorAll('*')) as HTMLElement[];
        for (let i = all.length - 1; i >= 0; i--) {
          const el = all[i];
          if (el.childElementCount > 2) continue;
          if (!isVisibleElement(el)) continue;
          if (contextElement.contains(el)) continue; // never click inside the field itself
          const text = el.textContent?.trim() ?? '';
          if (!text || text.length > 80) continue;
          const normalized = normalize(text); // normalize ONCE per candidate per attempt
          if (normalized === wanted || normalized.includes(wanted)) {
            dispatchFullMouseSequence(el);
            if (el.parentElement instanceof HTMLElement) {
              dispatchFullMouseSequence(el.parentElement);
            }
            clicked = true;
            break outer;
          }
        }
      }

      if (clicked) {
        resolve(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        resolve(false);
        return;
      }
      setTimeout(attempt, intervalMs);
    };
    setTimeout(attempt, intervalMs);
  });
}

// PERF/DEDUPE: one in-flight overlay selection per select. apply() used to fire-and-forget
// up to TWO scans per call and retryApply fired a third — three concurrent full-document
// walks per field. All overlay interactions now share a single stored promise.
const pendingOptionResolutions = new WeakMap<HTMLSelectElement, Promise<boolean>>();

function beginOverlaySelection(el: HTMLSelectElement, targetText: string, timeoutMs?: number): Promise<boolean> {
  const existing = pendingOptionResolutions.get(el);
  if (existing) return existing; // same interaction already in flight — never double-scan
  const promise = waitForOptionSelection(el.ownerDocument, targetText, el, timeoutMs);
  pendingOptionResolutions.set(el, promise);
  // Auto-clear once settled so a LATER interaction can re-arm, and swallow rejections.
  void promise.finally(() => {
    if (pendingOptionResolutions.get(el) === promise) pendingOptionResolutions.delete(el);
  }).catch(() => {});
  return promise;
}

export const NativeSelectAdapter: InteractionAdapter = {
  name: 'NativeSelectAdapter',

  canHandle(control: ControlTarget): boolean {
    return control.kind === 'select' && control.element instanceof HTMLSelectElement;
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    const el = control.element as HTMLSelectElement;
    const strValue = String(value);

    // Find matching option (by value or by displayed text)
    let targetIndex = -1;
    let matchedText = '';
    for (let i = 0; i < el.options.length; i++) {
      const opt = el.options[i];
      if (opt.value === strValue || opt.text === strValue || normalize(opt.text) === normalize(strValue)) {
        targetIndex = i;
        matchedText = opt.text || opt.value;
        break;
      }
    }

    if (targetIndex === -1) {
      // Nothing matched natively — still try the custom overlay path if the select is hidden.
      // PERF: shares ONE in-flight resolution promise (no duplicate scans).
      if (!isVisibleElement(el)) {
        const trigger = findCustomTrigger(el);
        if (trigger) {
          dispatchFullMouseSequence(trigger);
          void beginOverlaySelection(el, strValue);
          return true;
        }
      }
      return false;
    }

    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    if (setter) {
      setter.call(el, el.options[targetIndex].value);
    } else {
      el.value = el.options[targetIndex].value;
    }
    el.selectedIndex = targetIndex;

    // Full event sequence. Order matters: focus → input → change → commit via blur.
    // Frameworks (React, Angular) commonly finalize state on change AND validate/commit
    // on blur; omitting blur leaves the page believing the interaction never finished.
    el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    const win = el.ownerDocument.defaultView;
    el.dispatchEvent(new (win?.KeyboardEvent ?? KeyboardEvent)('keyup', { bubbles: true, cancelable: true, key: 'ArrowDown' }));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
    try {
      el.blur?.();
    } catch {
      // ignore
    }

    // Some frameworks also listen to the option click on the custom overlay.
    const matchedOption = el.options[targetIndex];
    if (matchedOption) matchedOption.selected = true;

    // If the select itself is hidden behind a custom dropdown UI, open it and click the
    // matching option so the rendered label updates too. PERF: one shared in-flight
    // promise — apply()'s two overlay paths and retryApply() never double-scan.
    if (!isVisibleElement(el)) {
      const trigger = findCustomTrigger(el);
      if (trigger) {
        dispatchFullMouseSequence(trigger);
        void beginOverlaySelection(el, matchedText || strValue);
      }
    }

    return true;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const el = control.element as HTMLSelectElement;
        
        // 1. Core value verification
        const baseResult = verifyDOMState(control, expectedValue);

        if (baseResult.outcome === 'VERIFIED_SUCCESS') {
          // 2. Verify the rendered label visible to the user matches too, when the native
          // select is hidden behind custom UI. The user must SEE the chosen value.
          if (!isVisibleElement(el)) {
            const rendered = normalize(visibleContainerText(el));
            const expectedStr = String(expectedValue);
            if (rendered && !rendered.includes(normalize(expectedStr)) && !normalize(expectedStr).includes(rendered)) {
              // Custom UI did not commit the selection — the interaction is unfinished.
              baseResult.outcome = 'FAILED';
              baseResult.diagnosticReason = 'rendered-label-mismatch';
            }
          }
        }
        
        resolve(baseResult);
      }, 60);
    });
  },

  /**
   * Second attempt with an alternate strategy: re-dispatch the interaction and wait for
   * the custom overlay option to actually get clicked before verification runs again.
   */
  retryApply(control: ControlTarget, value: string | boolean): Promise<boolean> {
    const el = control.element as HTMLSelectElement;
    const strValue = String(value);

    // Re-run the native apply first (it is idempotent).
    this.apply(control, value);

    if (isVisibleElement(el)) {
      // Native select visible: the value is already committed above.
      return Promise.resolve(true);
    }

    // Hidden select: drive the custom overlay explicitly and await the click. Uses the
    // shared resolution (longer budget for a retry) instead of spawning a third scan.
    const trigger = findCustomTrigger(el);
    if (!trigger) return Promise.resolve(false);
    dispatchFullMouseSequence(trigger);
    return beginOverlaySelection(el, strValue, 2500);
  },
};
