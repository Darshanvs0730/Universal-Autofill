import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';
import { verifyDOMState } from '../verification';

/**
 * Dispatch a realistic key/input event sequence after a value has already been set on the
 * element. Masking libraries (phone/date/currency inputs) commonly listen for keydown +
 * beforeinput + keyup rather than a bare `input` event from a programmatic value assignment,
 * so we replay the shape of a genuine keystroke for the final typed character.
 */
export function dispatchTypingSequence(el: HTMLInputElement | HTMLTextAreaElement, currentValue: string): void {
  const lastChar = currentValue.length > 0 ? currentValue[currentValue.length - 1] : '';
  const view = el.ownerDocument.defaultView ?? undefined;
  const KeyboardEventCtor = view?.KeyboardEvent ?? (typeof KeyboardEvent !== 'undefined' ? KeyboardEvent : undefined);
  const InputEventCtor = view?.InputEvent ?? (typeof InputEvent !== 'undefined' ? InputEvent : undefined);

  const keyInit = { bubbles: true, cancelable: true, key: lastChar || 'Unidentified' };

  if (KeyboardEventCtor) {
    el.dispatchEvent(new KeyboardEventCtor('keydown', keyInit));
  }

  if (InputEventCtor) {
    el.dispatchEvent(new InputEventCtor('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: lastChar }));
    el.dispatchEvent(new InputEventCtor('input', { bubbles: true, inputType: 'insertText', data: lastChar }));
  } else {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  if (KeyboardEventCtor) {
    el.dispatchEvent(new KeyboardEventCtor('keyup', keyInit));
  }

  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export const NativeTextAdapter: InteractionAdapter = {
  name: 'NativeTextAdapter',

  canHandle(control: ControlTarget): boolean {
    return (control.kind === 'text' || control.kind === 'textarea') && 
           (control.element instanceof HTMLInputElement || control.element instanceof HTMLTextAreaElement);
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    const el = control.element as HTMLInputElement | HTMLTextAreaElement;
    const strValue = String(value);

    // Bypass React's prototype setter to ensure native events fire correctly
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    if (setter) {
      setter.call(el, strValue);
    } else {
      el.value = strValue;
    }
    
    // Smart Phone Number Fallback: If the site's strict field mask rejected the + or country code,
    // the value will be empty. If so, strip to just the core digits (bounded by the field's own
    // maxLength) and try again. We must NOT hardcode dial codes here — country-code decisions are
    // made generically in fill.ts before we ever reach this fallback.
    if (el.value === '' && strValue.replace(/[^0-9]/g, '').length >= 8) {
      let digits = strValue.replace(/[^0-9]/g, '');
      if (el.maxLength && el.maxLength > 0 && el.maxLength !== 524288 && digits.length > el.maxLength) {
        digits = digits.slice(-el.maxLength);
      }
      if (setter) setter.call(el, digits);
      else el.value = digits;
    }
    
    // Fire a realistic key/beforeinput/input/keyup/change sequence so masked/date/phone
    // inputs (and the libraries that format them) treat this as genuine typing rather than
    // a bare programmatic value set. The AriaComboboxAdapter mirrors this keydown/keyup pattern.
    dispatchTypingSequence(el, el.value);

    // Commit via blur. React and form libraries frequently finalize/validate state only on
    // blur/focusout — without this the DOM shows the value but the framework never picked it
    // up (the "filled but not completed" symptom).
    try {
      el.focus?.({ preventScroll: true });
      el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
      el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
      el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      el.blur?.();
    } catch {
      // Fallback: plain Event if FocusEvent construction fails in an exotic environment
      el.dispatchEvent(new Event('blur', { bubbles: true }));
    }
    return true;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      // Wait briefly for framework to render and reconcile DOM state
      setTimeout(() => {
        resolve(verifyDOMState(control, expectedValue));
      }, 50);
    });
  }
};
