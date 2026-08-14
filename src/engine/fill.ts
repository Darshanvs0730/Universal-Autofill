import type { AmbiguityEntry, AutofillSession, AutofillFieldResult, FieldContext, ProfileRecord } from '../shared/types';
import { analyzeField, planControlFill } from './index';
import type { ControlTarget } from './controls';
import { NativeTextAdapter, NativeSelectAdapter, NativeCheckableAdapter, AriaCheckableAdapter, AriaComboboxAdapter } from './adapters';

const ADAPTERS = [
  NativeTextAdapter,
  NativeSelectAdapter,
  NativeCheckableAdapter,
  AriaCheckableAdapter,
  AriaComboboxAdapter
];

function getAdapter(control: ControlTarget) {
  return ADAPTERS.find(a => a.canHandle(control));
}

function createSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

function escapeAttributeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}



function isNativeCheckable(element: HTMLElement): element is HTMLInputElement {
  return element instanceof HTMLInputElement && (element.type === 'checkbox' || element.type === 'radio');
}

function isVisible(element: HTMLElement): boolean {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return Boolean(style && style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && element.getClientRects().length);
}

function currentChoiceState(element: HTMLElement): boolean | undefined {
  if (isNativeCheckable(element)) return element.checked;
  const ariaChecked = element.getAttribute('aria-checked');
  if (ariaChecked === 'true') return true;
  if (ariaChecked === 'false') return false;
  return undefined;
}

function dispatchActivation(target: HTMLElement) {
  // Native dispatch approach (already centered by engine loop)
  target.focus?.({ preventScroll: true });
  const rect = target.getBoundingClientRect();
  const eventInit = { bubbles: true, cancelable: true, composed: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  const PointerEventCtor = target.ownerDocument.defaultView?.PointerEvent;
  const pointerEvent = (type: string) => PointerEventCtor
    ? new PointerEventCtor(type, eventInit)
    : new MouseEvent(type, eventInit);
  target.dispatchEvent(pointerEvent('pointerdown'));
  target.dispatchEvent(new MouseEvent('mousedown', eventInit));
  target.dispatchEvent(pointerEvent('pointerup'));
  target.dispatchEvent(new MouseEvent('mouseup', eventInit));
  // One activation only. Calling both a label and its input causes a double toggle.
  target.click();
}

function interactionTargets(element: HTMLElement): HTMLElement[] {
  const doc = element.ownerDocument;
  const targets: HTMLElement[] = [];
  const add = (candidate: Element | null | undefined) => {
    if (candidate instanceof HTMLElement && !targets.includes(candidate)) targets.push(candidate);
  };
  add(element.closest('label'));
  if (element.id) add(doc.querySelector(`label[for="${escapeAttributeValue(element.id)}"]`));
  add(element.closest('[role="checkbox"], [role="radio"]'));
  add(element);
  add(element.previousElementSibling);
  add(element.nextElementSibling);
  return targets.sort((a, b) => Number(isVisible(b)) - Number(isVisible(a)));
}

function setNativeChecked(input: HTMLInputElement, desired: boolean) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
  setter?.call(input, desired);
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
}

function verifyAndRecover(control: ControlTarget, desired: boolean) {
  const element = control.element;
  const verify = (remainingAttempts: number) => {
    const state = currentChoiceState(element);
    if (state === desired) {
      element.dataset.uaFillStatus = 'verified';
      return;
    }
    if (remainingAttempts > 0) {
      const fallback = interactionTargets(element).find((candidate) => candidate !== element);
      if (fallback) dispatchActivation(fallback);
      scheduleFrame(() => verify(remainingAttempts - 1));
      return;
    }
    element.dataset.uaFillStatus = 'verification-failed';
    console.warn('[Universal Autofill] Control did not accept its value', { kind: control.kind, label: control.label });
    element.dispatchEvent(new CustomEvent('ua:fill-verification', { bubbles: true, detail: { status: 'failed' } }));
  };
  element.dataset.uaFillStatus = 'pending';
  scheduleFrame(() => verify(1));
}

function scheduleFrame(callback: () => void) {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(callback);
  else setTimeout(callback, 0);
}

function setChoice(control: ControlTarget, desired: boolean): boolean {
  const element = control.element;
  if (currentChoiceState(element) === desired) {
    element.dataset.uaFillStatus = 'verified';
    return true;
  }

  const target = interactionTargets(element)[0];
  if (target) dispatchActivation(target);
  if (currentChoiceState(element) !== desired && isNativeCheckable(element)) {
    setNativeChecked(element, desired);
  }
  verifyAndRecover(control, desired);
  return true;
}

function selectMatchingOption(options: string[], value: string) {
  const target = normalize(value);
  if (!target) return null;

  let match = options.find((option) => normalize(option) === target);
  if (match) return match;

  if (/^\d+$/.test(target)) {
    const targetNum = parseInt(target, 10);
    for (const option of options) {
      const numbers = option.match(/\d+/g)?.map(Number);
      if (numbers && numbers.length >= 2) {
        if (targetNum >= numbers[0] && targetNum <= numbers[1]) return option;
      } else if (numbers && numbers.length === 1) {
        if (option.includes('<') && targetNum < numbers[0]) return option;
        if (option.includes('>') && targetNum > numbers[0]) return option;
        if (option.includes('+') && targetNum >= numbers[0]) return option;
      }
    }

    match = options.find((option) => new RegExp(`\\b${target}\\b`).test(normalize(option)));
    if (match) return match;
  }

  return options.find((option) => {
    const norm = normalize(option);
    return norm.includes(target) || target.includes(norm);
  }) ?? null;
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

function waitForOptionAndClick(targetText: string, contextElement: HTMLElement, triggerElement: HTMLElement | null, maxWaitMs = 1500) {
  const doc = contextElement.ownerDocument || document;
  const start = Date.now();
  
  const attempt = () => {
    const leafElements = getDeepElements(doc.body, '*').filter(el => el.children.length <= 2) as HTMLElement[];
    leafElements.reverse(); // Popups are usually at the end of the DOM
    const visibleLeaves = leafElements.filter(el => {
      const s = window.getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' && el.offsetHeight > 0;
    });
    
    const visibleTexts = visibleLeaves.map(el => el.textContent?.trim() ?? '').filter(Boolean);
    const match = selectMatchingOption(visibleTexts, targetText);
    
    if (match) {
      const visibleOptions = visibleLeaves.filter(el => {
        const text = el.textContent?.trim();
        return text === match || (text && text.includes(match.trim()));
      });
      
      let clickedAny = false;
      for (const visibleOption of visibleOptions) {
        if (contextElement.contains(visibleOption) || (triggerElement && visibleOption === triggerElement) || (triggerElement && triggerElement.contains(visibleOption))) {
          continue;
        }
        
        visibleOption.scrollIntoView({ block: 'nearest' });
        const targets = [visibleOption, visibleOption.parentElement].filter(Boolean) as HTMLElement[];
        for (const target of targets) {
          const rect = target.getBoundingClientRect();
          const clientX = rect.left + rect.width / 2;
          const clientY = rect.top + rect.height / 2;
          const eventInit = { bubbles: true, cancelable: true, clientX, clientY };
          
          target.dispatchEvent(new PointerEvent('pointerdown', eventInit));
          target.dispatchEvent(new MouseEvent('mousedown', eventInit));
          target.click();
          target.dispatchEvent(new MouseEvent('mouseup', eventInit));
          target.dispatchEvent(new PointerEvent('pointerup', eventInit));
        }
        clickedAny = true;
      }
      if (clickedAny) return;
    }

    if (Date.now() - start < maxWaitMs) {
      requestAnimationFrame(attempt);
    }
  };
  
  setTimeout(attempt, 100); // Give initial click 100ms to open the dropdown
}

function fillCombobox(element: HTMLInputElement, value: string): boolean {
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

    setNativeValue(element, value);
    
    setTimeout(() => {
      const targetValue = value.trim().toLowerCase();

      // Step 1: Try ARIA-targeted listbox
      const listboxId = element.getAttribute('aria-controls') ?? element.getAttribute('aria-owns');
      const listbox = listboxId ? document.getElementById(listboxId) : null;
      if (listbox) {
        const ariaOptions = Array.from(listbox.querySelectorAll('[role="option"], li, .option, .item')) as HTMLElement[];
        const ariaMatch =
          ariaOptions.find(o => o.textContent?.trim().toLowerCase() === targetValue) ??
          ariaOptions.find(o => o.textContent?.trim().toLowerCase().startsWith(targetValue)) ??
          ariaOptions.find(o => o.textContent?.trim().toLowerCase().includes(targetValue));
        if (ariaMatch) {
          ariaMatch.scrollIntoView({ block: 'nearest' });
          ariaMatch.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
          ariaMatch.click();
          ariaMatch.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
          element.blur();
          return;
        }
      }

      // Step 2: Global DOM walk with polling for lazy-rendered or animated custom popups
      waitForOptionAndClick(targetValue, element, trigger);
      element.blur();
    }, 50); 

    return true;
  } catch {
    return false;
  }
}

function applyControlValue(control: ControlTarget, value: string | boolean | null): boolean {
  if (value == null) return false;

  if (control.kind === 'text' || control.kind === 'textarea') {
    if (typeof value !== 'string') return false;
    setNativeValue(control.element as HTMLInputElement | HTMLTextAreaElement, value);
    return true;
  }

  if (control.kind === 'combobox') {
    if (typeof value !== 'string') return false;
    return fillCombobox(control.element as HTMLInputElement, value);
  }

  if (control.kind === 'select') {
    if (typeof value !== 'string') return false;
    const select = control.element as HTMLSelectElement;
    
    // Get all option texts
    const optionsTexts = Array.from(select.options).map((option) => option.textContent?.trim() ?? '').filter(Boolean);
    const match = selectMatchingOption(optionsTexts, value);
    if (!match) return false;
    
    const matchedOption = Array.from(select.options).find((option) => option.textContent?.trim() === match);
    if (!matchedOption) return false;
    
    // Use setNativeValue to bypass React/Vue's setter interception
    setNativeValue(select, matchedOption.value);
    
    // Some frameworks also listen to the click on the option itself
    matchedOption.selected = true;
    
    // Fire generic events
    select.dispatchEvent(new UIEvent('change', { bubbles: true, view: window }));
    select.dispatchEvent(new Event('input', { bubbles: true }));

    // NEW: If the select is hidden, try to click the custom UI overlay!
    const style = window.getComputedStyle(select);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0' || select.offsetHeight === 0) {
       // 1. Click the closest visible sibling or parent to open the custom dropdown.
       let trigger: HTMLElement | null = null;
       if (select.previousElementSibling instanceof HTMLElement && select.previousElementSibling.offsetHeight > 0) {
         trigger = select.previousElementSibling;
       } else if (select.nextElementSibling instanceof HTMLElement && select.nextElementSibling.offsetHeight > 0) {
         trigger = select.nextElementSibling;
       } else if (select.parentElement && select.parentElement.offsetHeight > 0) {
         trigger = select.parentElement;
       }

       if (trigger) {
         trigger.focus();
         trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
         trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
         trigger.click();
         trigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
         trigger.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
       }
       
       // 2. Poll the DOM for the custom option to appear, then click it.
       const targetText = match.trim().toLowerCase();
       waitForOptionAndClick(targetText, select, trigger);
    }
    
    return true;
  }

  if (control.kind === 'radio') {
    if (typeof value !== 'string') return false;
    const root = control.element.getRootNode() as Document | DocumentFragment;
    
    let candidates: Element[] = [];
    const groupName = control.element.getAttribute('name');
    if (groupName) {
      candidates = Array.from(root.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${escapeAttributeValue(groupName)}"]`));
    }
    
    // If name matching found only 1 or 0 candidates, they might be using unique names for radio buttons.
    // Fall back to structural grouping!
    if (candidates.length <= 1) {
      let container = control.element.parentElement;
      while (container && container !== document.body) {
        const radios = container.querySelectorAll('input[type="radio"], [role="radio"]');
        if (radios.length > 1) {
          candidates = Array.from(radios);
          break;
        }
        container = container.parentElement;
      }
    }
    if (candidates.length === 0) candidates = [control.element];
    
    // BETTER TEXT EXTRACTION
    const target = candidates.find((candidate) => {
      let text = undefined;
      const closestLabel = candidate.closest('label');
      if (closestLabel && closestLabel.querySelectorAll('input[type="radio"], [role="radio"]').length === 1) {
        text = closestLabel.textContent;
      }
      if (!text && candidate.id) text = candidate.ownerDocument.querySelector(`label[for="${escapeAttributeValue(candidate.id)}"]`)?.textContent;
      if (!text) text = candidate.nextElementSibling?.textContent;
      if (!text && candidate instanceof HTMLInputElement) text = candidate.value;
      
      // Only use parent text if this is the ONLY radio button in that parent!
      if (!text && candidate.parentElement && candidate.parentElement.querySelectorAll('input[type="radio"], [role="radio"]').length === 1) {
        text = candidate.parentElement.textContent;
      }
      
      if (!text) text = candidate.getAttribute('aria-label') || candidate.textContent;
      
      const normText = normalize(text || '');
      const normVal = normalize(value);
      
      console.log(`[UA Debug] Evaluating Radio Candidate:`, {
        html: candidate.outerHTML,
        textExtracted: text,
        normText,
        normVal
      });

      if (normText === normVal) {
        console.log(`[UA Debug] EXACT MATCH FOUND for ${normVal}`);
        return true;
      }
      const words = normText.split(/\s+/);
      if (words.includes(normVal)) {
        if (normVal === 'no' && words.includes('yes')) {
          console.log(`[UA Debug] REJECTED: Contains competing 'yes'`);
          return false;
        }
        if (normVal === 'yes' && words.includes('no')) {
          console.log(`[UA Debug] REJECTED: Contains competing 'no'`);
          return false;
        }
        console.log(`[UA Debug] WORD MATCH FOUND for ${normVal}`);
        return true;
      }
      return false;
    });

    if (!target) {
      return false;
    }

    return setChoice({ ...control, element: target }, true);
  }

  if (control.kind === 'checkbox') {
    const desired = typeof value === 'boolean' ? value : (value === 'true' || value === 'yes');
    return setChoice(control, desired);
  }

  return false;
}

export function buildAutofillSession(url: string, results: AutofillFieldResult[], disambiguationLog?: AmbiguityEntry[]): AutofillSession {
  return { sessionId: createSessionId(), url, createdAt: Date.now(), results, disambiguationLog };
}

export function predictControls(
  fields: Array<{ fieldId: string; context: FieldContext; control: ControlTarget }>,
  profile: ProfileRecord,
  persistedConsumedFields?: Map<string, number>,
): import('../shared/types').PlannedFill[] {
  const plannedFills: import('../shared/types').PlannedFill[] = [];
  const plannedFields = fields.map((field) => ({
    field,
    planned: planControlFill(field.context, profile, field.control),
  }));

  const hasCountryCodeField = plannedFields.some((f) => f.planned.prediction?.canonicalField === 'contact.phoneCountryCode');
  const consumedFields = persistedConsumedFields ?? new Map<string, number>();

  for (const { field, planned } of plannedFields) {
    if (!planned.prediction) {
      const reason = (planned as any).diagnosticReason || 'no-match';
      plannedFills.push({
        fieldId: field.fieldId,
        label: field.context.label || field.context.placeholder || field.fieldId,
        prediction: null,
        value: '',
        band: 'skip',
        isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
        outcome: 'skipped',
        diagnosticReason: reason,
      });
      continue;
    }

    const canonicalField = planned.prediction.canonicalField;
    const instanceIndex = consumedFields.get(canonicalField) ?? 0;

    if (canonicalField.startsWith('employment.') && profile.employmentHistory && instanceIndex < profile.employmentHistory.length) {
      const entry = profile.employmentHistory[instanceIndex];
      if (canonicalField === 'employment.currentEmployer') planned.value = entry.employer;
      else if (canonicalField === 'employment.currentJobTitle') planned.value = entry.jobTitle;
    } else if (canonicalField.startsWith('education.') && profile.educationHistory && instanceIndex < profile.educationHistory.length) {
      const entry = profile.educationHistory[instanceIndex];
      if (canonicalField === 'education.college') planned.value = entry.college;
      else if (canonicalField === 'education.degree') planned.value = entry.degree;
      else if (canonicalField === 'education.fieldOfStudy') planned.value = entry.fieldOfStudy ?? '';
      else if (canonicalField === 'education.graduationYear') planned.value = entry.graduationYear ?? '';
      else if (canonicalField === 'education.gpa') planned.value = entry.gpa ?? '';
      else if (canonicalField === 'education.percentage') planned.value = entry.percentage ?? entry.gpa ?? '';
    } else if (instanceIndex > 0 && !canonicalField.startsWith('consent.') && !canonicalField.startsWith('personal.')) {
      plannedFills.push({
        fieldId: field.fieldId,
        label: field.context.label || field.context.placeholder || canonicalField,
        prediction: planned.prediction,
        value: planned.value,
        band: 'review',
        isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
        outcome: 'planned',
        diagnosticReason: 'duplicate-field-review',
      });
      continue;
    }

    if (canonicalField === 'contact.phone' && typeof planned.value === 'string') {
      const match = profile.phone?.match(/^(\+\d{1,4})/);
      const countryCode = match ? match[1] : '';
      
      let shouldStrip = hasCountryCodeField;
      
      if (!shouldStrip && countryCode && field.control.element instanceof HTMLElement) {
        const el = field.control.element as HTMLInputElement;
        
        // If max length is explicitly constrained, they don't want the full country code
        const maxLenAttr = el.getAttribute('maxlength');
        if (maxLenAttr && parseInt(maxLenAttr, 10) > 0 && parseInt(maxLenAttr, 10) <= 12) {
          shouldStrip = true;
        } else if (el.maxLength > 0 && el.maxLength <= 12 && el.maxLength !== 524288) {
          shouldStrip = true;
        }
        
        // Look for a plus sign followed by 1 to 4 digits in a wider DOM context.
        // We walk up 3 levels to ensure we capture sibling custom dropdowns (which are often wrapped in their own divs).
        if (!shouldStrip) {
          let contextNode: HTMLElement = el;
          for (let i = 0; i < 3 && contextNode.parentElement; i++) {
            contextNode = contextNode.parentElement;
          }
          const wideContext = contextNode.textContent || '';
          if (/\+\d{1,4}/.test(wideContext)) {
            shouldStrip = true;
          }
        }
      }

      if (shouldStrip && countryCode && planned.value.startsWith(countryCode)) {
        planned.value = planned.value.substring(countryCode.length);
      }
    }

    // Always strip spaces, hyphens, and parentheses from phone numbers for broader compatibility
    if (canonicalField === 'contact.phone' && typeof planned.value === 'string') {
      planned.value = planned.value.replace(/[\s()-]+/g, '');
    }

    if (canonicalField === 'experience.previousEmployee') {
      const isFresher = profile.experienceLevel?.toLowerCase().includes('fresh') || profile.yearsOfExperience === '0';
      if (isFresher) {
        planned.value = 'No';
        planned.band = 'auto';
      }
    }

    if (canonicalField === 'consent.communications' && (field.control.kind === 'checkbox' || field.control.kind === 'radio')) {
      planned.value = true;
      planned.band = 'auto';
    }

    const isManualEntry = (canonicalField.startsWith('consent.') && canonicalField !== 'consent.communications') || canonicalField === 'custom.freeText';
    let outcome: any;
    let diagnosticReason: string | undefined;
    let band = planned.band;

    if (!planned.value && !isManualEntry) {
      band = 'skip';
      outcome = 'skipped';
      diagnosticReason = 'no-answer';
    } else if (isManualEntry) {
      band = 'review';
      outcome = 'planned';
      diagnosticReason = 'sensitive-review-required';
      // For consent checkboxes, default the planned value to true if not set,
      // so the user can review and approve it.
      if (planned.value == null && field.control.kind === 'checkbox') {
        (planned as any).value = true;
      }
    } else if (band !== 'auto' && band !== 'review') {
      outcome = 'skipped';
      diagnosticReason = 'low-confidence';
    }

    const isUserEdited = field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false;

    if (!diagnosticReason && (band === 'auto' || band === 'review') || isManualEntry) {
      consumedFields.set(canonicalField, instanceIndex + 1);
    }

    const uselessLabels = ['your answer', 'your email address', 'choose', 'select', 'required'];
    const isUseful = (t?: string) => t && t.length > 1 && !uselessLabels.includes(t.toLowerCase().trim());
    const displayLabel = (isUseful(field.context.label) ? field.context.label : undefined)
      || (isUseful(field.context.nearbyText) ? field.context.nearbyText : undefined)
      || (isUseful(field.context.placeholder) ? field.context.placeholder : undefined)
      || (isUseful(field.context.ariaLabel) ? field.context.ariaLabel : undefined)
      || canonicalField;

    plannedFills.push({
      fieldId: field.fieldId,
      label: displayLabel!,
      prediction: planned.prediction,
      value: planned.value,
      band: isUserEdited ? 'skip' : band,
      isUserEdited,
      outcome: isUserEdited ? 'user_edited' : (outcome || 'planned'),
      diagnosticReason: isUserEdited ? 'user-edited' : diagnosticReason,
    });
  }

  return plannedFills;
}

export async function applyConfirmedFills(
  fills: Array<{ fieldId: string; value: string | string[] | boolean }>,
  fields: Array<{ fieldId: string; control: ControlTarget }>
): Promise<Array<{ fieldId: string; previousValue: any; outcome: import('../shared/types').FillOutcome; diagnosticReason?: string }>> {
  const results = [];

  for (const fill of fills) {
    const target = fields.find(f => f.fieldId === fill.fieldId);
    if (!target) continue;

    try {
      const adapter = getAdapter(target.control);
      if (!adapter) {
        results.push({ fieldId: fill.fieldId, previousValue: null, outcome: 'unsupported' as const, diagnosticReason: 'no-adapter' });
        continue;
      }
      
      const el = target.control.element as HTMLInputElement;
      
      // Smart scrolling: only scroll if the field isn't comfortably in the viewport
      const rect = el.getBoundingClientRect();
      const isInView = rect.top >= 150 && rect.bottom <= (window.innerHeight - 150);
      if (!isInView) {
        el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      let prevValue: any = el.value;
      if (target.control.kind === 'checkbox' || target.control.kind === 'radio') prevValue = el.checked;

      const applied = adapter.apply(target.control, Array.isArray(fill.value) ? fill.value[0] : fill.value);
      
      if (applied) {
        const verification = await adapter.verify(target.control, Array.isArray(fill.value) ? fill.value[0] : fill.value);
        results.push({ fieldId: fill.fieldId, previousValue: prevValue, outcome: verification.outcome, diagnosticReason: verification.diagnosticReason });
        
        if (verification.outcome === 'verified' || verification.outcome === 'applied_unverified') {
          el.classList.add('ua-auto-fill');
          el.style.outline = '2px solid #22c55e';
          // Add a short premium delay between each field so the user can watch the "magic" happen live
          await new Promise(resolve => setTimeout(resolve, 150));
        } else {
          el.style.outline = '2px solid #f97316';
        }
      } else {
         results.push({ fieldId: fill.fieldId, previousValue: prevValue, outcome: 'verification_failed' as const, diagnosticReason: 'apply-failed' });
      }
    } catch (err) {
      results.push({ fieldId: fill.fieldId, previousValue: null, outcome: 'verification_failed' as const, diagnosticReason: 'exception' });
      console.warn(`[Universal Autofill] Error applying field ${fill.fieldId}:`, err);
    }
  }

  return results;
}

export function analyzeControls(fields: Array<{ fieldId: string; context: FieldContext }>, profile: ProfileRecord) {
  return fields.map((field) => ({
    fieldId: field.fieldId,
    prediction: analyzeField(field.context, profile),
  }));
}
