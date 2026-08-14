import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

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
      let candidates: Element[] = [];
      const groupName = el.getAttribute('name') || el.getAttribute('data-name');
      
      if (groupName) {
        candidates = Array.from(root.querySelectorAll(`[role="radio"][name="${groupName.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`));
        if (candidates.length === 0) {
           candidates = Array.from(root.querySelectorAll(`[role="radio"][data-name="${groupName.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`));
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
        
        const nextSib = candidate.nextElementSibling;
        if (nextSib && !nextSib.matches('input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"], .chip')) {
          textSources.push(nextSib.textContent);
        }
        
        if (candidate instanceof HTMLInputElement) {
          textSources.push(candidate.value);
        }
        if (candidate.parentElement && candidate.parentElement.querySelectorAll('input[type="radio"], [role="radio"], .chip').length === 1) {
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
        if (clickTarget.getAttribute('aria-checked') === 'true') return true;
        dispatchActivation(clickTarget);
        return true;
      }
      return false;
    }
    
    // Fallback checkbox logic
    const targetState = Boolean(value);
    const isChecked = el.getAttribute('aria-checked') === 'true';
    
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
        const targetStateStr = Boolean(expectedValue) ? 'true' : 'false';
        const currentState = control.element.getAttribute('aria-checked');
        const isChip = control.element.classList.contains('chip');
        const hasActiveStyle = Array.from(control.element.classList).some(c => c.includes('select') || c.includes('active') || c.includes('check'));
        
        if (currentState === targetStateStr || (isChip && (hasActiveStyle || !expectedValue || currentState === null))) {
          resolve({ outcome: 'verified' });
        } else {
          resolve({ outcome: 'verification_failed', diagnosticReason: 'aria-state-mismatch' });
        }
      }, 50);
    });
  }
};
