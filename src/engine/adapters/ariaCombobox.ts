import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';
import { verifyDOMState } from '../verification';
import { dispatchTypingSequence } from './nativeText';

// The apply() polling loop can take up to this long to click the resolved option. verify()
// should not assert until at least this much time has passed, and the async apply itself now
// resolves a promise when the option is clicked (or this timeout elapses) so callers can await
// completion rather than firing-and-forgetting.
const OPTION_RESOLUTION_TIMEOUT_MS = 2500;
const OPTION_POLL_INTERVAL_MS = 100;
const OPTION_MAX_ATTEMPTS = 25;

// apply() records the promise for the in-flight option resolution here, keyed by element, so
// verify() (and applyConfirmedFills) can await the same completion instead of racing a timer.
const pendingResolutions = new WeakMap<HTMLElement, Promise<boolean>>();

// Expose the pending-resolution map to tests so they can await option selection.
export function getPendingComboboxResolution(el: HTMLElement): Promise<boolean> | undefined {
  return pendingResolutions.get(el);
}

function normalize(value: string) {
  // Strip emojis, flags, dial codes, parenthesis, dashes
  let stripped = value.replace(/[\u{1F1E6}-\u{1F1FF}]+/gu, ''); // Strip flags
  stripped = stripped.replace(/\(\+\d{1,4}\)/g, ''); // India (+91)
  stripped = stripped.replace(/-\s*\+\d{1,4}/g, ''); // India - +91
  stripped = stripped.replace(/\+\d{1,4}/g, ''); // India +91
  return stripped.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

// Basic Levenshtein distance for fuzzy matching
function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
    }
  }
  return matrix[a.length][b.length];
}

export function selectMatchingOption(options: string[], answer: string): string | null {
  const target = normalize(answer);
  if (!target || target.length === 0) return null;

  // 1. Exact normalized match & 2. Metadata stripped match (handled by normalize)
  let match = options.find((option) => {
    const norm = normalize(option);
    return norm.length > 0 && norm === target;
  });
  if (match) return match;
  
  // 3. Starts with match
  match = options.find((option) => {
    const norm = normalize(option);
    return norm.length >= 2 && (norm.startsWith(target) || target.startsWith(norm));
  });
  if (match) return match;
  
  // 4. Contains match (ONLY for normalized options with at least 3 characters!)
  match = options.find((option) => {
    const norm = normalize(option);
    if (norm.length < 3) return false;
    return norm.includes(target) || target.includes(norm);
  });
  if (match) return match;

  // 5. Fuzzy match (allow max distance of 2 for longer words)
  if (target.length >= 5) {
    match = options.find((option) => {
      const norm = normalize(option);
      return norm.length >= 5 && levenshteinDistance(norm, target) <= 2;
    });
    if (match) return match;
  }
  
  return null;
}

function getDeepElements(root: Document | DocumentFragment | Element, selector: string): Element[] {
  const elements = Array.from(root.querySelectorAll(selector));
  const allElements = Array.from(root.querySelectorAll('*'));
  for (const el of allElements) {
    if (el.shadowRoot) {
      elements.push(...getDeepElements(el.shadowRoot, selector));
    }
  }
  return elements;
}

/**
 * PERF: resolve the ACTUAL dropdown option container instead of scanning the whole
 * document. Resolution order:
 *   1. `aria-controls` target (Headless UI / Downshift set it once the listbox opens)
 *   2. `aria-activedescendant` ancestor listbox
 *   3. any open `[role="listbox"]` element in the document (ARIA standard — Google Forms,
 *      React Select, Workday all use it for open dropdowns)
 *   4. last resort: the whole document (legacy behaviour — options exist outside any
 *      listbox container, so narrowing here would be UNSAFE)
 */
function findListboxRoot(element: HTMLElement): HTMLElement | Document | ShadowRoot {
  const rootNode = element.getRootNode() as Document;
  const doc = rootNode instanceof ShadowRoot ? rootNode : (element.ownerDocument ?? rootNode);

  const controlsId = element.getAttribute('aria-controls');
  if (controlsId && 'getElementById' in doc) {
    const controlled = (doc as Document | ShadowRoot).getElementById(controlsId);
    if (controlled instanceof HTMLElement) return controlled;
  }

  const activeId = element.getAttribute('aria-activedescendant');
  if (activeId && 'getElementById' in doc) {
    const active = (doc as Document | ShadowRoot).getElementById(activeId);
    if (active instanceof Element) {
      const listbox = active.closest('[role="listbox"]');
      if (listbox instanceof HTMLElement) return listbox;
    }
  }

  const anyListbox = doc?.querySelector('[role="listbox"]');
  if (anyListbox instanceof HTMLElement) return anyListbox;

  return rootNode;
}

/**
 * One polling-session-wide option finder. The leaf list is collected ONCE per session
 * from the scoped listbox container and cached across poll attempts; a MutationObserver
 * invalidates the cache when the dropdown subtree changes (options rendering, filters),
 * so stale options are never re-used and no per-attempt full-document scan occurs.
 * Falls back to a full-body scan only when no listbox container exists yet.
 */
function createOptionFinder(element: HTMLElement) {
  let cachedLeaves: HTMLElement[] | null = null;
  let cacheRoot: Node | null = null;
  let observer: MutationObserver | null = null;

  const invalidate = () => { cachedLeaves = null; };

  const collect = (): HTMLElement[] => {
    const root = findListboxRoot(element);
    const leaves = getDeepElements(root as any, '*').filter((el) => {
      if (el.children.length > 0) return false; // Strictly only true leaf nodes
      if (el.closest('a')) return false; // NEVER click links during combobox resolution
      if (el.classList.contains('vnumgf') || el.getAttribute('aria-label')?.includes('Required')) return false; // Skip Google Forms required asterisks!
      const text = el.textContent?.trim() || '';
      if (text.length === 0 || text.length > 80 || text === '*' || text === 'Draft saved') return false;
      return true;
    }) as HTMLElement[];
    leaves.reverse();

    if (root !== cacheRoot) {
      observer?.disconnect();
      observer = null;
      cacheRoot = root;
      // Only attach a subtree observer when we are narrowed to a real listbox container.
      // Observing the WHOLE document would negate the performance win (and risk churn), so
      // in the legacy full-document case we simply re-collect every attempt as before.
      if (root instanceof HTMLElement && typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver(invalidate);
        try {
          observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true });
        } catch {
          // Observing an unusual root failed — cached leaves will still be invalidated on
          // the next container switch (cacheRoot mismatch) so correctness is preserved.
          observer = null;
        }
      }
    }
    return leaves;
  };

  const getVisibleLeaves = (): HTMLElement[] => {
    // Cache only when narrowed to a concrete (mutation-watched) listbox container. For the
    // full-document fallback root we re-collect every attempt — same as legacy behaviour —
    // because without a scoped observer the cache can never be invalidated.
    if (cacheRoot instanceof HTMLElement && cachedLeaves) {
      return cachedLeaves.filter((el) => {
        const s = window.getComputedStyle(el);
        return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' && el.offsetHeight > 0;
      });
    }
    const leaves = collect();
    const visible = leaves.filter((el) => {
      const s = window.getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' && el.offsetHeight > 0;
    });
    cachedLeaves = leaves;
    return visible;
  };

  const dispose = () => {
    observer?.disconnect();
    observer = null;
    cachedLeaves = null;
    cacheRoot = null;
  };

  return { getVisibleLeaves, dispose };
}

export const AriaComboboxAdapter: InteractionAdapter = {
  name: 'AriaComboboxAdapter',

  canHandle(control: ControlTarget): boolean {
    return control.kind === 'combobox';
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    const element = control.element as HTMLInputElement;
    const strValue = String(value);
    
    try {
      let trigger: HTMLElement | null = null;
      const rSelectControl = element.closest('.select__control, .select-control, [class*="control"]');
      if (rSelectControl instanceof HTMLElement && rSelectControl.offsetHeight > 0) {
        trigger = rSelectControl;
      } else if (element.previousElementSibling instanceof HTMLElement && element.previousElementSibling.offsetHeight > 0) {
        trigger = element.previousElementSibling;
      } else if (element.nextElementSibling instanceof HTMLElement && element.nextElementSibling.offsetHeight > 0) {
        trigger = element.nextElementSibling;
      } else if (element.parentElement && element.parentElement.offsetHeight > 0) {
        trigger = element.parentElement;
      } else {
        trigger = element;
      }
  
      // Send standard click sequence to open the dropdown
      trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      trigger.focus();
      trigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  
      // Fully activate the input to trigger API fetches
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      element.focus();
      element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

      // Type into the input to filter options (frameworks like React Select need real event sequences)
      // We import dispatchTypingSequence from nativeText.ts
      dispatchTypingSequence(element, strValue);


      // 3. Fallback resolution if there's no active descendant.
      // Rather than fire-and-forget, we return a promise that resolves TRUE when the option is
      // clicked and FALSE when the polling window elapses. The promise is stored so verify()
      // (and applyConfirmedFills) can await the same completion.
      // PERF: uses the scoped option finder (see createOptionFinder) so we do NOT re-scan the
      // whole document on every poll attempt.
      const finder = createOptionFinder(element);
      const resolution = new Promise<boolean>((resolveOption) => {
        const targetValue = strValue.trim().toLowerCase();
        if (!targetValue) {
          finder.dispose();
          resolveOption(false);
          return;
        }
        let attempts = 0;
        const attempt = () => {
          attempts++;
          if (attempts > OPTION_MAX_ATTEMPTS) {
            console.warn(`[Universal Autofill] Combobox failed: Timed out after ${OPTION_RESOLUTION_TIMEOUT_MS}ms waiting for option: "${strValue}"`);
            finder.dispose();
            resolveOption(false);
            return;
          }

          const visibleLeaves = finder.getVisibleLeaves();

          const visibleTexts = visibleLeaves.map(el => el.textContent?.trim() ?? '').filter(Boolean);
          const match = selectMatchingOption(visibleTexts, targetValue);
          if (match) {


            // First try exact match, then try includes
            let visibleOption = visibleLeaves.find(el => el.textContent?.trim() === match);
            if (!visibleOption) {
              visibleOption = visibleLeaves.find(el => {
                const text = el.textContent?.trim();
                return text && text.includes(match.trim());
              });
            }

            if (visibleOption && !trigger?.contains(visibleOption)) {

              const rect = visibleOption.getBoundingClientRect();
              const clickEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                clientX: rect.left + rect.width / 2,
                clientY: rect.top + rect.height / 2
              });
              visibleOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
              visibleOption.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
              visibleOption.dispatchEvent(clickEvent);

              // Commit the committed option with the framework-facing event trio.
              // Headless UI / React Select finalize state on change + input + blur;
              // without these the option appeared selected but the interaction
              // never finished (site reverts / keeps requiring interaction).
              try {
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
                element.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
                element.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
              } catch {
                // ignore environments without FocusEvent constructor
              }

              finder.dispose();
              resolveOption(true);
              return;
            }
          }
          setTimeout(attempt, OPTION_POLL_INTERVAL_MS);
        };
        setTimeout(attempt, 50);
      });

      pendingResolutions.set(element, resolution);
      // Swallow the (never-rejecting) promise's result here so an un-awaited apply() cannot
      // surface an unhandled rejection; verify() awaits the same stored promise.
      void resolution.catch(() => false);

      return true;
    } catch {
      return false;
    }
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    const el = control.element as HTMLInputElement;

    // Await the actual option-resolution promise created by apply() rather than racing a fixed
    // timer. If none exists (apply not called / already cleared) fall back to a bounded wait.
    const resolution = pendingResolutions.get(el) ??
      new Promise<boolean>((r) => setTimeout(() => r(false), OPTION_RESOLUTION_TIMEOUT_MS));

    return resolution.then((clicked) => new Promise<VerificationResult>((resolve) => {
      pendingResolutions.delete(el);
      // Force a blur so the site's React framework can run its validation/cleanup, then read state.
      try {
        el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
        el.blur?.();
      } catch {
        // ignore
      }

      const readState = () => {
        if (!clicked) {
          resolve({ outcome: 'FAILED', diagnosticReason: 'OPTION_NOT_FOUND' });
          return;
        }

        const baseResult = verifyDOMState(control, expectedValue);
        
        // AriaCombobox often uses a hidden input plus a visual chip.
        // If the core value verification fails, check the rendered visual chip as a fallback.
        if (baseResult.outcome === 'FAILED') {
          const expectedStr = String(expectedValue);
          const norm = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
          const target = norm(expectedStr);

          // Priority 1: Check visually displayed chip text
          const displayed = getDisplayedValue(el);
          if (displayed && (norm(displayed) === target || norm(displayed).includes(target))) {
            baseResult.outcome = 'VERIFIED_SUCCESS';
            baseResult.actualDOMValue = displayed;
            baseResult.normalizedDOMValue = norm(displayed);
            baseResult.diagnosticReason = undefined;
          }

          // Priority 2: Check aria-selected option in the listbox
          if (baseResult.outcome === 'FAILED') {
            const listbox = findListboxRoot(el);
            if (listbox instanceof Element || listbox instanceof Document || listbox instanceof DocumentFragment) {
              const selectedOpt = listbox.querySelector('[aria-selected="true"]');
              if (selectedOpt && selectedOpt.textContent) {
                const optText = selectedOpt.textContent;
                if (norm(optText) === target || norm(optText).includes(target)) {
                  baseResult.outcome = 'VERIFIED_SUCCESS';
                  baseResult.actualDOMValue = optText;
                  baseResult.normalizedDOMValue = norm(optText);
                  baseResult.diagnosticReason = undefined;
                }
              }
            }
          }

          // Priority 3: Check associated hidden input (React-select heavily relies on this for form submission)
          if (baseResult.outcome === 'FAILED') {
            const container = el.closest('[class*="combobox"], [class*="select"], [class*="control"]') ?? el.parentElement ?? el;
            const hiddenInput = container?.querySelector('input[type="hidden"]') as HTMLInputElement | null;
            if (hiddenInput && hiddenInput.value) {
              const hiddenVal = hiddenInput.value;
              if (norm(hiddenVal) === target || norm(hiddenVal).includes(target) || target.includes(norm(hiddenVal))) {
                baseResult.outcome = 'VERIFIED_SUCCESS';
                baseResult.actualDOMValue = hiddenVal;
                baseResult.normalizedDOMValue = norm(hiddenVal);
                baseResult.diagnosticReason = undefined;
              }
            }
          }
        }
        
        resolve(baseResult);
      };

      // Give the framework a couple of render cycles to reflect the committed option.
      setTimeout(readState, 80);
    }));
  },

  /**
   * Alternate strategy after a failed verification: re-open the dropdown via keyboard
   * (ArrowDown + Enter) and re-verify. Some combobox implementations ignore synthetic
   * mouse sequences but honor keyboard selection.
   */
  retryApply(control: ControlTarget, value: string | boolean): Promise<boolean> {
    const el = control.element as HTMLInputElement;
    const strValue = String(value);
    const KeyboardCtor = el.ownerDocument.defaultView?.KeyboardEvent ?? KeyboardEvent;

    try {
      el.focus?.();
      // Attempt 2: Keyboard Fallback (ArrowDown + Enter)
      el.dispatchEvent(new KeyboardCtor('keydown', { bubbles: true, cancelable: true, key: 'ArrowDown' }));
      el.dispatchEvent(new KeyboardCtor('keydown', { bubbles: true, cancelable: true, key: 'Enter' }));
      
      let trigger: HTMLElement | null = null;
      const rSelectControl = el.closest('.select__control, .select-control, [class*="control"]');
      if (rSelectControl instanceof HTMLElement && rSelectControl.offsetHeight > 0) {
        trigger = rSelectControl;
      } else if (el.previousElementSibling instanceof HTMLElement && el.previousElementSibling.offsetHeight > 0) {
        trigger = el.previousElementSibling;
      } else if (el.nextElementSibling instanceof HTMLElement && el.nextElementSibling.offsetHeight > 0) {
        trigger = el.nextElementSibling;
      } else if (el.parentElement && el.parentElement.offsetHeight > 0) {
        trigger = el.parentElement;
      } else {
        trigger = el;
      }
      
      trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));

      // Re-arm the resolution promise using the scoped finder: wait for a DOM leaf that
      // matches the value and click it (keyboard-first attempt above). PERF: same scoped,
      // cached scan as apply() — never a full-document rescan per attempt.
      const finder = createOptionFinder(el);
      const resolution = new Promise<boolean>((resolveOption) => {
        const targetValue = strValue.trim().toLowerCase();
        if (!targetValue) {
          finder.dispose();
          resolveOption(false);
          return;
        }
        let attempts = 0;
        const attempt = () => {
          attempts++;
          if (attempts > OPTION_MAX_ATTEMPTS) {
            finder.dispose();
            resolveOption(false);
            return;
          }
          const visibleLeaves = finder.getVisibleLeaves();
          const visibleTexts = visibleLeaves.map((node) => node.textContent?.trim() ?? '').filter(Boolean);
          const match = selectMatchingOption(visibleTexts, targetValue);
          if (match) {
            const visibleOption = visibleLeaves.find((node) => node.textContent?.trim() === match) ??
              visibleLeaves.find((node) => node.textContent?.trim()?.toLowerCase().includes(match.trim().toLowerCase()));
            if (visibleOption) {
              visibleOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
              visibleOption.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
              visibleOption.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
              finder.dispose();
              resolveOption(true);
              return;
            }
          }
          setTimeout(attempt, OPTION_POLL_INTERVAL_MS);
        };
        setTimeout(attempt, 60);
      });

      pendingResolutions.set(el, resolution);
      void resolution.catch(() => false);
      return Promise.resolve(true);
    } catch {
      return Promise.resolve(false);
    }
  },
};

/** Read the currently displayed selected value of a combobox (chip / single-value render). */
function getDisplayedValue(el: HTMLElement): string {
  const container = el.closest('[class*="combobox"], [class*="select"], [class*="control"]') ?? el.parentElement ?? el;
  const chip = container?.querySelector(
    '[class*="singleValue"], [class*="single-value"], .chip, [class*="placeholder-hidden"]'
  ) ?? container?.querySelector('[class*="value"]');
  const chipText = chip?.textContent?.trim();
  return chipText ?? '';
}
