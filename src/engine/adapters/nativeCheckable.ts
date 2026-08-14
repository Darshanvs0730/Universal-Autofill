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
      let candidates: Element[] = [];
      const groupName = el.getAttribute('name');
      
      if (groupName) {
        candidates = Array.from(root.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${groupName.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`));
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
      
      const normalizeTextExact = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
      const normalizeTextWords = (v: string) => v.toLowerCase().replace(/[^a-z0-9\s]/g, '');
      const normValExact = normalizeTextExact(value);
      const normValWord = normalizeTextWords(value).trim();
      
      let clickTarget: HTMLElement | null = null;
      for (const candidate of candidates) {
        const textSources: (string | null | undefined)[] = [
          candidate.getAttribute('value'),
          candidate.getAttribute('aria-label')
        ];
        
        if (candidate.id) {
          const labelFor = root.querySelector(`label[for="${candidate.id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`);
          textSources.push(labelFor?.textContent);
        }
        
        textSources.push(candidate.parentElement?.textContent);
        textSources.push(candidate.nextElementSibling?.textContent);
        if (candidate instanceof HTMLInputElement) {
          textSources.push(candidate.value);
        }
        if (candidate.parentElement && candidate.parentElement.querySelectorAll('input[type="radio"], [role="radio"]').length === 1) {
          textSources.push(candidate.parentElement.textContent);
        }
        textSources.push(candidate.textContent);
        
        const validTexts = textSources.filter(Boolean) as string[];
        
        let matched = false;
        for (const rawText of validTexts) {
          const exactText = normalizeTextExact(rawText);
          if (exactText === normValExact) {
            matched = true;
            break;
          }
          
          const wordText = normalizeTextWords(rawText);
          const words = wordText.split(/\s+/).filter(Boolean);
          if (words.includes(normValWord)) {
            if (normValWord === 'no' && words.includes('yes')) continue;
            if (normValWord === 'yes' && words.includes('no')) continue;
            matched = true;
            break;
          }
        }
        
        if (matched) {
          clickTarget = candidate as HTMLElement;
          break;
        }
      }
      
      if (clickTarget) {
        if (clickTarget instanceof HTMLInputElement && clickTarget.checked) return true;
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
        const targetState = Boolean(expectedValue);
        
        if (el.checked === targetState) {
          resolve({ outcome: 'verified' });
        } else {
          // Fallback forced setter if click failed (due to React capturing or other issues)
          const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'checked')?.set;
          if (setter) {
            setter.call(el, targetState);
          } else {
            el.checked = targetState;
          }
          el.dispatchEvent(new Event('change', { bubbles: true }));
          
          if (el.checked === targetState) {
             resolve({ outcome: 'verified' });
          } else {
             resolve({ outcome: 'verification_failed', diagnosticReason: 'state-mismatch' });
          }
        }
      }, 50);
    });
  }
};
