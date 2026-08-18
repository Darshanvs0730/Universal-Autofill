import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

function isVisible(element: HTMLElement): boolean {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return Boolean(style && style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && element.getClientRects().length > 0);
}

function dispatchActivation(target: HTMLElement) {
  // Native dispatch approach (already centered by engine loop)
  const rect = target.getBoundingClientRect();
  const eventInit = { bubbles: true, cancelable: true, composed: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  const PointerEventCtor = target.ownerDocument.defaultView?.PointerEvent;
  const pointerEvent = (type: string) => PointerEventCtor
    ? new PointerEventCtor(type, eventInit)
    : new MouseEvent(type, eventInit);
    
  target.dispatchEvent(pointerEvent('pointerdown'));
  target.dispatchEvent(new MouseEvent('mousedown', eventInit));
  target.dispatchEvent(new MouseEvent('mouseup', eventInit));
  target.dispatchEvent(pointerEvent('pointerup'));
  target.click();
}

function escapeAttr(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/** Collect all radios in the same group as `el` (by name, then structural grouping). */
function groupCandidates(el: HTMLInputElement): Element[] {
  const root = el.ownerDocument;
  let candidates: Element[] = [];
  const groupName = el.getAttribute('name');

  if (groupName) {
    candidates = Array.from(root.querySelectorAll(`input[type="radio"][name="${escapeAttr(groupName)}"]`));
  }

  if (candidates.length <= 1) {
    let container = el.parentElement;
    while (container && container !== document.body) {
      const radios = container.querySelectorAll('input[type="radio"], [role="radio"]');
      if (radios.length > 1) {
        candidates = Array.from(radios);
        break;
      }
      container = container.parentElement;
    }
  }
  if (candidates.length === 0) candidates = [el];
  return candidates;
}

const normalizeExact = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
const normalizeWords = (v: string) => v.toLowerCase().replace(/[^a-z0-9\s]/g, '');

/** True when the candidate's visible text/value matches the wanted answer. */
function candidateMatchesText(candidate: Element, root: Document | typeof candidate.ownerDocument, value: string): boolean {
  const normValExact = normalizeExact(value);
  const normValWord = normalizeWords(value).trim();

  const textSources: (string | null | undefined)[] = [
    candidate.getAttribute('value'),
    candidate.getAttribute('aria-label'),
  ];
  if (candidate.id) {
    const labelFor = root.querySelector(`label[for="${escapeAttr(candidate.id)}"]`);
    textSources.push(labelFor?.textContent);
  }
  textSources.push(candidate.nextElementSibling?.textContent);
  if (candidate instanceof HTMLInputElement) textSources.push(candidate.value);
  textSources.push(candidate.textContent);

  for (const raw of textSources) {
    if (!raw) continue;
    if (normalizeExact(raw) === normValExact) return true;
    const words = normalizeWords(raw).split(/\s+/).filter(Boolean);
    if (words.includes(normValWord)) {
      if (normValWord === 'no' && words.includes('yes')) continue;
      if (normValWord === 'yes' && words.includes('no')) continue;
      return true;
    }
  }
  return false;
}

function setNativeCheckedState(input: HTMLInputElement, desired: boolean) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'checked')?.set;
  if (setter) setter.call(input, desired);
  else input.checked = desired;
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
}

/** Maps a group representative element → the candidate input actually targeted by apply(). */
const lastRadioTarget = new WeakMap<HTMLElement, HTMLElement>();

export const NativeCheckableAdapter: InteractionAdapter = {
  name: 'NativeCheckableAdapter',

  canHandle(control: ControlTarget): boolean {
    return (control.kind === 'checkbox' || control.kind === 'radio') && 
           control.element instanceof HTMLInputElement &&
           (control.element.type === 'checkbox' || control.element.type === 'radio');
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    const el = control.element as HTMLInputElement;
    
    if (control.kind === 'radio' && typeof value === 'string') {
      const root = el.ownerDocument;
      const candidates = groupCandidates(el);

      let clickTarget: HTMLElement | null = null;
      for (const candidate of candidates) {
        if (candidateMatchesText(candidate, root, value)) {
          clickTarget = candidate as HTMLElement;
          break;
        }
      }

      if (clickTarget) {
        // Record which candidate we are trying to select so verify() can assert the
        // ACTUAL clicked element's state (verifying only the group representative
        // caused false "validated"/"failed" results when the representative was a
        // different radio than the one matching the answer).
        if (clickTarget instanceof HTMLInputElement) {
          lastRadioTarget.set(el, clickTarget);
          if (clickTarget.checked) return true;
        }
        dispatchActivation(clickTarget);
        return true;
      }
      return false; // Did not find matching radio button
    }
    
    // Fallback checkbox logic
    const targetState = Boolean(value);
    
    if (el.checked === targetState) {
      return true; // Already in desired state
    }
    
    // Find best target to click (never click both)
    let clickTarget: HTMLElement = el;
    
    if (!isVisible(el)) {
      // Find label
      if (el.id) {
        const label = el.ownerDocument.querySelector(`label[for="${el.id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`) as HTMLElement;
        if (label && isVisible(label)) {
          clickTarget = label;
        }
      }
      if (clickTarget === el) {
        const parentLabel = el.closest('label');
        if (parentLabel && isVisible(parentLabel)) {
          clickTarget = parentLabel;
        }
      }
      if (clickTarget === el && el.nextElementSibling instanceof HTMLElement && isVisible(el.nextElementSibling)) {
        clickTarget = el.nextElementSibling;
      }
    }
    
    dispatchActivation(clickTarget);
    return true;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const el = control.element as HTMLInputElement;

        // Radios: verify the candidate we actually clicked (or re-resolve it from the group).
        if (control.kind === 'radio') {
          const target = (lastRadioTarget.get(el) as HTMLInputElement | undefined)
            ?? (groupCandidates(el).find((c) => c instanceof HTMLInputElement && candidateMatchesText(c, el.ownerDocument, String(expectedValue))) as HTMLInputElement | undefined);

          if (target instanceof HTMLInputElement && target.checked === true) {
            lastRadioTarget.delete(el);
            resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: String(expectedValue), actualDOMValue: String(expectedValue) });
            return;
          }

          // Click failed (React capturing, etc.) → fallback forced setter on the target.
          if (target instanceof HTMLInputElement) {
            setNativeCheckedState(target, true);
            if (target.checked === true) {
              lastRadioTarget.delete(el);
              resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: String(expectedValue), actualDOMValue: String(expectedValue) });
              return;
            }
          }
          resolve({ outcome: 'FAILED', diagnosticReason: 'radio-state-mismatch', expectedValue: String(expectedValue), actualDOMValue: target instanceof HTMLInputElement ? String(target.checked) : 'not-found' });
          return;
        }

        const targetState = Boolean(expectedValue);
        
        if (el.checked === targetState) {
          resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: String(targetState), actualDOMValue: String(el.checked) });
        } else {
          // Fallback forced setter if click failed (due to React capturing or other issues)
          setNativeCheckedState(el, targetState);

          if (el.checked === targetState) {
             resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: String(targetState), actualDOMValue: String(el.checked) });
          } else {
             resolve({ outcome: 'FAILED', diagnosticReason: 'state-mismatch', expectedValue: String(targetState), actualDOMValue: String(el.checked) });
          }
        }
      }, 50);
    });
  },
};
