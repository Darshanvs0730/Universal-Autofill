import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

function selectMatchingOption(options: string[], answer: string): string | null {
  const target = normalize(answer);
  if (!target || target.length === 0) return null;

  // 1. Exact match
  let match = options.find((option) => {
    const norm = normalize(option);
    return norm.length > 0 && norm === target;
  });
  if (match) return match;
  
  // 2. Starts with match
  match = options.find((option) => {
    const norm = normalize(option);
    return norm.length >= 2 && (norm.startsWith(target) || target.startsWith(norm));
  });
  if (match) return match;
  
  // 3. Contains match (ONLY for normalized options with at least 3 characters!)
  match = options.find((option) => {
    const norm = normalize(option);
    if (norm.length < 3) return false;
    return norm.includes(target) || target.includes(norm);
  });
  return match ?? null;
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
      if (element.previousElementSibling instanceof HTMLElement && element.previousElementSibling.offsetHeight > 0) {
        trigger = element.previousElementSibling;
      } else if (element.nextElementSibling instanceof HTMLElement && element.nextElementSibling.offsetHeight > 0) {
        trigger = element.nextElementSibling;
      } else if (element.parentElement && element.parentElement.offsetHeight > 0) {
        trigger = element.parentElement;
      } else {
        trigger = element;
      }
  
      trigger.focus();
      trigger.click();
      trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      trigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      trigger.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  
      // Fully activate the input to trigger API fetches
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      element.focus();
      element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

      // Send a keydown to wake up React Select / Downshift
      element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'B', code: 'KeyB', charCode: 66 }));

      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
      if (setter) {
        setter.call(element, strValue);
      } else {
        element.value = strValue;
      }
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      
      // Send a keyup to trigger the search API
      element.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, cancelable: true, key: 'e', code: 'KeyE', charCode: 101 }));
      
      console.log(`[Universal Autofill] Combobox value set, starting polling for option: "${strValue}"`);

      // 3. Fallback resolution if there's no active descendant
      // In complex portals, we just wait a bit and scan the DOM for the text
      setTimeout(() => {
         const targetValue = strValue.trim().toLowerCase();
         if (targetValue) {
           let attempts = 0;
           const attempt = () => {
             attempts++;
             if (attempts > 25) {
               console.warn(`[Universal Autofill] Combobox failed: Timed out after 2.5s waiting for option: "${strValue}"`);
               return;
             }
             
             const leafElements = getDeepElements(document.body, '*').filter(el => {
               if (el.children.length > 0) return false; // Strictly only true leaf nodes
               if (el.closest('a')) return false; // NEVER click links during combobox resolution
               if (el.classList.contains('vnumgf') || el.getAttribute('aria-label')?.includes('Required')) return false; // Skip Google Forms required asterisks!
               const text = el.textContent?.trim() || '';
               if (text.length === 0 || text.length > 80 || text === '*' || text === 'Draft saved') return false; // Ignore empty/asterisk elements
               return true;
             }) as HTMLElement[];
             
             leafElements.reverse();
             const visibleLeaves = leafElements.filter(el => {
               const s = window.getComputedStyle(el);
               return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' && el.offsetHeight > 0;
             });
             
             const visibleTexts = visibleLeaves.map(el => el.textContent?.trim() ?? '').filter(Boolean);
             const match = selectMatchingOption(visibleTexts, targetValue);
             if (match) {
               console.log(`[Universal Autofill] Combobox found match in DOM: "${match}"`);
               
               // First try exact match, then try includes
               let visibleOption = visibleLeaves.find(el => el.textContent?.trim() === match);
               if (!visibleOption) {
                 visibleOption = visibleLeaves.find(el => {
                   const text = el.textContent?.trim();
                   return text && text.includes(match.trim());
                 });
               }
               
               if (visibleOption && !trigger?.contains(visibleOption)) {
                 console.log(`[Universal Autofill] Combobox clicking option element:`, visibleOption);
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
                 return;
               }
             }
             setTimeout(attempt, 100);
           };
           attempt();
         }
       }, 50);
      
      return true;
    } catch {
      return false;
    }
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      // Due to the complexity of custom comboboxes, and as per Blueprint 9. Phase 0,
      // if we cannot easily read an aria-activedescendant or native value, we return applied_unverified.
      setTimeout(() => {
        const el = control.element as HTMLInputElement;
        // Force a blur so the site's React framework can run its validation/cleanup
        el.blur();
        
        setTimeout(() => {
          if (!el.value || el.value.trim() === '') {
            // The site cleared the field, meaning our combobox selection failed
            resolve({ outcome: 'verification_failed', diagnosticReason: 'cleared-by-site' });
          } else if (el.value === String(expectedValue)) {
            resolve({ outcome: 'verified' });
          } else {
            resolve({ outcome: 'applied_unverified' });
          }
        }, 50);
      }, 2600); // Wait long enough for the async apply polling (2.5s) to finish
    });
  }
};
