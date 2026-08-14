import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

export const NativeSelectAdapter: InteractionAdapter = {
  name: 'NativeSelectAdapter',

  canHandle(control: ControlTarget): boolean {
    return control.kind === 'select' && control.element instanceof HTMLSelectElement;
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    const el = control.element as HTMLSelectElement;
    const strValue = String(value);
    
    // Find matching option
    let targetIndex = -1;
    for (let i = 0; i < el.options.length; i++) {
      if (el.options[i].value === strValue || el.options[i].text === strValue) {
        targetIndex = i;
        break;
      }
    }
    
    if (targetIndex !== -1) {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
      if (setter) {
        setter.call(el, el.options[targetIndex].value);
      } else {
        el.value = el.options[targetIndex].value;
      }
      el.selectedIndex = targetIndex;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    
    return false;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const el = control.element as HTMLSelectElement;
        const selectedOption = el.options[el.selectedIndex];
        if (selectedOption && (selectedOption.value === String(expectedValue) || selectedOption.text === String(expectedValue))) {
          resolve({ outcome: 'verified' });
        } else {
          resolve({ outcome: 'verification_failed', diagnosticReason: 'value-mismatch' });
        }
      }, 50);
    });
  }
};
