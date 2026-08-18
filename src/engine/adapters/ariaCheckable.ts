import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

function isVisible(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && el.offsetHeight > 0;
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

function ariaGroupCandidates(el: HTMLElement): Element[] {
  const root = el.ownerDocument;
  let candidates: Element[] = [];
  const groupName = el.getAttribute('name') || el.getAttribute('data-name');

  if (groupName) {
    candidates = Array.from(root.querySelectorAll(`[role="radio"][name="${escapeAttr(groupName)}"]`));
    if (candidates.length === 0) {
      candidates = Array.from(root.querySelectorAll(`[role="radio"][data-name="${escapeAttr(groupName)}"]`));
    }
  }

  if (candidates.length <= 1) {
    let container = el.parentElement;
    while (container && container !== document.body) {
      const radios = container.querySelectorAll('input[type="radio"], [role="radio"], .chip');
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

function ariaCandidateMatches(candidate: Element, root: Document, value: string): boolean {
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
  const nextSib = candidate.nextElementSibling;
  if (nextSib && !nextSib.matches('input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"], .chip')) {
    textSources.push(nextSib.textContent);
  }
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

function ariaCheckedState(el: Element): boolean {
  return el.getAttribute('aria-checked') === 'true' ||
    (el instanceof HTMLInputElement && el.checked === true) ||
    Array.from(el.classList ?? []).some((c) => /selected|checked|active/i.test(c));
}

/** Maps a group representative → the candidate element apply() actually activated. */
const lastAriaTarget = new WeakMap<HTMLElement, HTMLElement>();

export const AriaCheckableAdapter: InteractionAdapter = {
  name: 'AriaCheckableAdapter',

  canHandle(control: ControlTarget): boolean {
    if (control.kind !== 'checkbox' && control.kind !== 'radio') return false;
    if (control.element instanceof HTMLInputElement) return false;
    const role = control.element.getAttribute('role');
    if (role === 'checkbox' || role === 'radio' || control.element.hasAttribute('aria-checked')) return true;
    if (control.element.classList.contains('chip')) return true;
    return false;
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    const el = control.element as HTMLElement;

    if (control.kind === 'radio' && typeof value === 'string') {
      const root = el.ownerDocument;
      const candidates = ariaGroupCandidates(el);

      let clickTarget: HTMLElement | null = null;
      for (const candidate of candidates) {
        if (ariaCandidateMatches(candidate, root, value)) {
          clickTarget = candidate as HTMLElement;
          break;
        }
      }

      if (clickTarget) {
        lastAriaTarget.set(el, clickTarget);
        if (ariaCheckedState(clickTarget)) return true;
        dispatchActivation(clickTarget);
        return true;
      }
      return false;
    }

    // Fallback checkbox logic
    const targetState = Boolean(value);
    const isChecked = ariaCheckedState(el);

    if (isChecked === targetState) {
      return true;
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
    }

    dispatchActivation(clickTarget);
    return true;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        if (control.kind === 'radio') {
          const el = control.element;
          // Verify the EXACT candidate apply() activated — the representative element of a
          // radio group is often a different option than the one we selected, so checking
          // only the representative produced false successes/failures.
          const target = lastAriaTarget.get(el) ??
            ariaGroupCandidates(el).find((c) => ariaCandidateMatches(c, el.ownerDocument, String(expectedValue)));

          if (target && ariaCheckedState(target)) {
            lastAriaTarget.delete(el);
            resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: String(expectedValue), actualDOMValue: String(expectedValue) });
            return;
          }

          resolve({ outcome: 'FAILED', diagnosticReason: 'aria-radio-state-mismatch', expectedValue: String(expectedValue), actualDOMValue: target ? String(ariaCheckedState(target)) : 'not-found' });
          return;
        }

        const el = control.element;
        const targetStateStr = Boolean(expectedValue) ? 'true' : 'false';
        const currentState = el.getAttribute('aria-checked');

        // Chip groups: a chip is "on" when it carries a selected/checked/active-style class or
        // an explicit aria-checked=true. The old condition validated unchecked chips as true
        // (always "success") which hid fill failures; now we require a positive on-signal.
        const isChip = el.classList.contains('chip');
        const chipOn = isChip && ariaCheckedState(el);
        const attrMatches = currentState === targetStateStr;

        if (attrMatches || chipOn) {
          resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: targetStateStr, actualDOMValue: currentState || (chipOn ? 'true' : 'false') });
        } else if (isChip && !expectedValue) {
          // Desired state is OFF and the chip is not on → validated.
          resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: targetStateStr, actualDOMValue: 'false' });
        } else {
          resolve({ outcome: 'FAILED', diagnosticReason: 'aria-state-mismatch', expectedValue: targetStateStr, actualDOMValue: currentState || 'false' });
        }
      }, 50);
    });
  },
};
