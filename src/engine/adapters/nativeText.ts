import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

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
    // the value will be empty. If so, strip to just the core 10 digits and try again!
    if (el.value === '' && strValue.replace(/[^0-9]/g, '').length >= 8) {
      let digits = strValue.replace(/[^0-9]/g, '');
      if (el.maxLength && el.maxLength > 0 && digits.length > el.maxLength) {
        digits = digits.slice(-el.maxLength);
      } else if (digits.length === 12 && digits.startsWith('91')) {
        digits = digits.slice(2);
      } else if (digits.length === 11 && digits.startsWith('1')) {
        digits = digits.slice(1);
      }
      if (setter) setter.call(el, digits);
      else el.value = digits;
    }
    
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      // Wait briefly for framework to render and reconcile DOM state
      setTimeout(() => {
        const el = control.element as HTMLInputElement | HTMLTextAreaElement;
        const actual = el.value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const expected = String(expectedValue).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        
        // If it's a perfect match after stripping formatting, or one fully contains the other
        if (actual === expected || (expected && actual.includes(expected)) || (actual && expected.includes(actual))) {
          resolve({ outcome: 'verified' });
        } else {
          resolve({ outcome: 'verification_failed', diagnosticReason: 'value-mismatch' });
        }
      }, 50);
    });
  }
};
