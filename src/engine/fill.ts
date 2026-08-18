import type { AmbiguityEntry, AutofillSession, AutofillFieldResult, ExtractedQuestion, ProfileRecord } from '../shared/types';
import { analyzeField, inferBand, planControlFill, resolveControlValue, type ControlTarget } from './index';
import { resolveChoice } from './optionResolver';
import { PipelineObserver } from './inspector';
import { NativeTextAdapter, NativeSelectAdapter, NativeCheckableAdapter, AriaCheckableAdapter, AriaComboboxAdapter, ResumeUploadAdapter } from './adapters';
import { dispatchTypingSequence } from './adapters/nativeText';
import { stripLeadingDialCode, stripPhoneFormatting } from './phone';

const ADAPTERS = [
  ResumeUploadAdapter,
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
  return `session_${Date.now()}_${crypto.randomUUID()}`;
}

export function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string): boolean {
  try {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
    if (setter) {
      setter.call(element, value);
    } else {
      element.value = value;
    }
    // For text inputs and textareas, dispatch a realistic key/beforeinput/input/keyup/change
    // sequence so masking libraries (phone/date) format correctly. <select> only cares about
    // change/input, so we keep the simple path there.
    if (element instanceof HTMLSelectElement) {
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      dispatchTypingSequence(element, element.value);
    }
    return true;
  } catch (err) {
    console.warn('[Universal Autofill] Failed to set native value', err);
    return false;
  }
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

/**
 * Canonicals for which a form legitimately asks the SAME category more than once —
 * each occurrence is its own distinct question and must NOT be demoted to the
 * "duplicate-field-review" band. Classic examples: two different behavioral STAR
 * questions that both classify as behavioral.*, several skill.* questions, or
 * repeated yes/no screening preferences. Structured single-slot fields (names,
 * education/employment history entries, location, salary) remain protected by
 * the duplicate-review rule.
 */
export function isRepeatableCanonical(canonicalField: string): boolean {
  if (canonicalField.startsWith('consent.')) return true;
  if (canonicalField.startsWith('personal.')) return true;
  if (canonicalField.startsWith('behavioral.')) return true;
  if (canonicalField.startsWith('skill.')) return true;
  if (canonicalField.startsWith('technical.')) return true;
  if (canonicalField === 'custom.answer' || canonicalField === 'custom.freeText') return true;
  if (canonicalField === 'preferences.flexibility' || canonicalField === 'preferences.relocation' || canonicalField === 'preferences.officeAttendance') return true;
  if (canonicalField === 'workAuthorization.eligible' || canonicalField === 'visaStatus.required') return true;
  return false;
}

/**
 * Detect a dedicated country/dial-code control that is immediately associated with a phone
 * input — e.g. a `<select>`/`<input>` sibling (or a sibling within the same field wrapper)
 * whose value/options look like a "+NN" dial code. This is intentionally narrow: it does NOT
 * scan wide ancestor text, so unrelated "+1" copy elsewhere on the page cannot trigger it.
 */
export function hasAssociatedDialCodeControl(phoneEl: HTMLElement): boolean {
  const dialCodeRe = /(^|\D)\+\d{1,4}(\D|$)/;

  const looksLikeDialCode = (el: Element): boolean => {
    if (el === phoneEl) return false;
    // Native select
    if (el instanceof HTMLSelectElement) {
      // A dial-code <select> has options like "+1", "+91", "IN +91", etc.
      return Array.from(el.options).some((opt) => dialCodeRe.test(opt.textContent ?? '') || dialCodeRe.test(opt.value ?? ''));
    }
    // Dedicated input
    if (el instanceof HTMLInputElement) {
      // A dedicated dial-code input is a short field pre-filled with "+NN".
      return dialCodeRe.test(el.value ?? '');
    }
    // intl-tel-input library and similar custom widgets
    if (el.matches('.iti__flag-container, .iti__country-container, .selected-dial-code, [class*="dial-code"]') || el.querySelector('.iti__flag-container, .iti__country-container, .selected-dial-code, [class*="dial-code"]')) {
      return true;
    }
    return false;
  };

  // 1. Immediate siblings of the phone field.
  const siblings = [phoneEl.previousElementSibling, phoneEl.nextElementSibling];
  for (const sib of siblings) {
    if (sib && looksLikeDialCode(sib)) return true;
    // A sibling wrapper that itself contains a dial-code control (common in phone widgets).
    if (sib) {
      const nested = sib.querySelector('select, input, .iti__flag-container, .iti__country-container, [class*="dial-code"]');
      if (nested && looksLikeDialCode(nested)) return true;
    }
  }

  // 2. Widget relationship detection (input[type=tel] -> container -> siblings/children)
  if (phoneEl instanceof HTMLInputElement && phoneEl.type === 'tel') {
    let container = phoneEl.parentElement;
    let depth = 0;
    while (container && container.tagName !== 'BODY' && depth < 3) {
      const controls = Array.from(container.querySelectorAll('select, input, div, span, button')).filter((c) => c !== phoneEl);
      if (controls.some(looksLikeDialCode)) return true;
      container = container.parentElement;
      depth++;
    }
  }

  // 3. CSS class based fallback
  const phoneWrapper = phoneEl.closest('.phone, .phone-field, .phone-input, .tel, .telephone, .intl-tel-input, .b24-form-field-phone, .iti');
  if (phoneWrapper) {
    const controls = Array.from(phoneWrapper.querySelectorAll('select, input, .iti__flag-container, .iti__country-container, [class*="dial-code"]')).filter((c) => c !== phoneEl);
    if (controls.some(looksLikeDialCode) || controls.some(c => c.matches('.iti__flag-container, .iti__country-container, [class*="dial-code"]'))) return true;
  }

  return false;
}

function escapeAttributeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Read the currently displayed value of a combobox for Undo. Custom comboboxes render the
 * chosen option as a "chip"/single-value element rather than storing it in el.value, so we
 * prefer that displayed text. Falls back to the raw input value when no chip is present.
 */
export function getComboboxDisplayValue(el: HTMLElement): string {
  const container = el.closest('.select__control, .select-control, [class*="control"], [class*="combobox"]') ?? el.parentElement ?? el;
  const chip = container.querySelector(
    '[class*="singleValue"], [class*="single-value"], [class*="multiValue"], [class*="multi-value"], .chip, [class*="chip"], [class*="tag"]'
  );
  const chipText = chip?.textContent?.trim();
  if (chipText) return chipText;
  if (el instanceof HTMLInputElement) return el.value;
  return el.textContent?.trim() ?? '';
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
      element.dataset.uaFillStatus = 'validated';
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
    element.dataset.uaFillStatus = 'validated';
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
        // Sort bounds to handle both "5 to 10" and "10 to 5" gracefully
        const sorted = [...numbers].sort((a, b) => a - b);
        if (targetNum >= sorted[0] && targetNum <= sorted[sorted.length - 1]) return option;
      } else if (numbers && numbers.length === 1) {
        if (option.match(/\b<\s*\d+/) && targetNum < numbers[0]) return option;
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

    if (!setNativeValue(element, value)) return false;
    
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
    return setNativeValue(control.element as HTMLInputElement | HTMLTextAreaElement, value);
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
    if (!setNativeValue(select, matchedOption.value)) return false;
    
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
      
      if (normText === normVal) {
        return true;
      }
      const words = normText.split(/\s+/);
      if (words.includes(normVal)) {
        if (normVal === 'no' && words.includes('yes')) return false;
        if (normVal === 'yes' && words.includes('no')) return false;
        return true;
      }
      return false;
    });

    if (!target) {
      return false;
    }

    if (!(target instanceof HTMLElement)) {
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
  fields: Array<{ fieldId: string; context: ExtractedQuestion; control: ControlTarget }>,
  profile: ProfileRecord,
  persistedConsumedFields?: Map<string, number>,
): import('../shared/types').PlannedFill[] {
  const plannedFills: import('../shared/types').PlannedFill[] = [];
  const plannedFields = fields.map((field) => {
    PipelineObserver.setActiveTrace(field.fieldId);
    return {
      field,
      planned: planControlFill(field.context, profile, field.control),
    };
  });

  const hasCountryCodeField = plannedFields.some((f) => f.planned.prediction?.canonicalField === 'contact.phoneCountryCode');
  const consumedFields = persistedConsumedFields ?? new Map<string, number>();

  for (const { field, planned } of plannedFields) {
    if (!planned.prediction) {
      const reason = (planned as any).diagnosticReason || 'no-match';
      plannedFills.push({
        fieldId: field.fieldId,
        label: field.context.questionText || field.fieldId,
        prediction: null,
        value: '',
        band: 'skip',
        isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
        status: 'SKIPPED',
        diagnosticReason: reason,
      } as any);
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
    } else if (instanceIndex > 0 && !isRepeatableCanonical(canonicalField)) {
      plannedFills.push({
        fieldId: field.fieldId,
        label: field.context.questionText || canonicalField,
        prediction: planned.prediction,
        value: planned.value,
        band: 'review',
        isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
        status: 'READY',
        diagnosticReason: 'duplicate-field-review',
      } as any);
      continue;
    }

    // ── Resume Upload (file input) ─────────────────────────────────────────────
    // Browsers forbid setting a file input programmatically, so we must never claim
    // we filled it. Surface it explicitly in the review band with a clear reason so
    // the user uploads the resume themselves — detection is real, completion is not.
    if (canonicalField === 'contact.resume' && field.control.kind === 'file') {
      plannedFills.push({
        fieldId: field.fieldId,
        label: field.context.questionText || 'Resume Upload',
        prediction: planned.prediction,
        value: '',
        band: 'review',
        isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
        status: 'READY',
        diagnosticReason: 'manual-upload-required',
      } as any);
      continue;
    }

    if (canonicalField === 'contact.phone' && typeof planned.value === 'string') {
      // Only strip a leading country/dial code when there is a clear, adjacent country-code
      // affordance — a dedicated dial-code field predicted on this form, OR a dedicated
      // dial-code select/input immediately associated with THIS phone field. We do NOT do a
      // broad ancestor text scan (which produced false positives) and we never hardcode dial
      // codes. stripLeadingDialCode preserves the digits when no code is present.
      const el = field.control.element instanceof HTMLElement ? (field.control.element as HTMLInputElement) : null;
      const hasAdjacentDialCode = el ? hasAssociatedDialCodeControl(el) : false;

      if (hasCountryCodeField || hasAdjacentDialCode) {
        planned.value = stripLeadingDialCode(planned.value);
      }
    }

    // Always strip spaces, hyphens, and parentheses from phone numbers for broader compatibility
    if (canonicalField === 'contact.phone' && typeof planned.value === 'string') {
      planned.value = stripPhoneFormatting(planned.value);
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

    // Auto-fill yes/no screening questions with sensible defaults
    const screeningFields = ['preferences.flexibility', 'preferences.relocation', 'preferences.officeAttendance'];
    if (screeningFields.includes(canonicalField) && planned.value === 'Yes') {
      planned.band = 'auto';
    }

    // Combobox & Select Answer Type Protection & Semantic Validation
    let plannedValueStr = planned.value != null ? String(planned.value) : (planned.prediction?.recommendedAnswer ?? '');
    if (plannedValueStr && typeof planned.value !== 'boolean' && (field.control.kind === 'combobox' || field.control.kind === 'select')) {
      planned.value = plannedValueStr;
      const el = field.control.element;
      let matchedOption = false;
      let optionsFound = false;
      let domOptions: string[] = [];

      // Extract available DOM options before execution
      if (el instanceof HTMLElement) {
        if (field.control.kind === 'select') {
          domOptions = Array.from((el as HTMLSelectElement).options).map(o => o.textContent?.trim() || '').filter(Boolean);
        } else {
          const root = el.getRootNode() as Document | ShadowRoot;
          const qFn = 'getElementById' in root ? root : el.ownerDocument;
          const listboxId = el.getAttribute('aria-controls') || el.getAttribute('list');
          let optionsEl: HTMLElement | null = null;
          if (listboxId) optionsEl = qFn.getElementById(listboxId);
          if (!optionsEl) optionsEl = el.closest('div, form')?.querySelector('[role="listbox"], datalist') as HTMLElement;
          
          if (optionsEl) {
            domOptions = Array.from(optionsEl.querySelectorAll('[role="option"], option')).map(o => o.textContent?.trim() || '').filter(Boolean);
          }
        }
        
        if (domOptions.length > 0) {
          optionsFound = true;
          const normalize = (val: string) => val.replace(/[\u{1F1E6}-\u{1F1FF}]+/gu, '').replace(/\(\+\d{1,4}\)/g, '').replace(/-\s*\+\d{1,4}/g, '').replace(/\+\d{1,4}/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
          
          // ── Yes/No Dropdown Protection ──
          const qText = (field.context.questionText || '').toLowerCase();
          const asksAboutExperience = 
            qText.includes('experience') || 
            qText.includes('familiar') || 
            qText.includes('proficient') || 
            qText.includes('proficiency') ||
            qText.includes('knowledge') ||
            qText.includes('worked with') ||
            qText.includes('used');
          
          const isFamiliarityIntent = asksAboutExperience || canonicalField.includes('technical') || canonicalField.includes('experience');
          const hasYesOption = domOptions.some(opt => normalize(opt) === 'yes');
          const hasNoOption = domOptions.some(opt => normalize(opt) === 'no');
          const isBooleanDropdown = hasYesOption && hasNoOption && domOptions.length <= 5;
          
          if (isBooleanDropdown && isFamiliarityIntent && planned.value.length > 10) {
            // Safe conversion: canonical intent is familiarity/experience and options are Yes/No
            planned.value = domOptions.find(opt => normalize(opt) === 'yes') || 'Yes';
          }
          
          const target = normalize(planned.value);
          let matchOptStr = domOptions.find(opt => {
            const norm = normalize(opt);
            return norm === target || (norm.length >= 2 && (norm.startsWith(target) || target.startsWith(norm))) || (norm.length >= 3 && (norm.includes(target) || target.includes(norm)));
          });

          // ── Range-Aware Matching for Experience ──
          if (!matchOptStr && canonicalField === 'experience.years') {
            const num = parseInt(planned.value, 10);
            if (!isNaN(num)) {
              matchOptStr = domOptions.find(opt => {
                const norm = normalize(opt);
                const bounds = norm.match(/\d+/g);
                if (bounds && bounds.length === 2) {
                  return num >= parseInt(bounds[0], 10) && num <= parseInt(bounds[1], 10);
                } else if (bounds && bounds.length === 1) {
                  if (norm.includes('+') || norm.includes('more') || norm.includes('over') || norm.includes('greater')) return num >= parseInt(bounds[0], 10);
                  if (norm.includes('<') || norm.includes('less') || norm.includes('under') || norm.includes('fewer')) return num <= parseInt(bounds[0], 10);
                }
                return false;
              });
            }
          }
          
          // ── Advanced Semantic Fallback ──
          if (!matchOptStr) {
             const resolved = resolveChoice(domOptions, profile, [planned.value], canonicalField);
             if (resolved) matchOptStr = resolved.value;
          }

          if (matchOptStr) {
            matchedOption = true;
            // ── Universal Rule ──
            // The final value MUST originate from available DOM options. Never inject profile text directly.
            planned.value = matchOptStr;
          }
        }
      }

      // ── Notice Period Strict Constraint ──
      if (canonicalField === 'preferences.noticePeriod') {
        if (!optionsFound || !matchedOption) {
          plannedFills.push({
            fieldId: field.fieldId,
            label: field.context.questionText || canonicalField,
            prediction: planned.prediction,
            value: planned.value,
            band: 'review',
            isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
            status: 'READY',
            diagnosticReason: 'NOTICE_PERIOD_OPTION_NOT_AVAILABLE',
          } as any);
          continue;
        }
      }

      // ── General Dropdown Safety ──
      if (optionsFound && !matchedOption) {
        plannedFills.push({
          fieldId: field.fieldId,
          label: field.context.questionText || canonicalField,
          prediction: planned.prediction,
          value: planned.value,
          band: 'review',
          isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
          status: 'READY',
          diagnosticReason: 'OPTION_VALUE_MISMATCH',
        } as any);
        continue;
      } else if (!optionsFound && planned.value.length > 50) {
        // Fallback length check if options are lazy-rendered and unavailable
        plannedFills.push({
          fieldId: field.fieldId,
          label: field.context.questionText || canonicalField,
          prediction: planned.prediction,
          value: planned.value,
          band: 'review',
          isUserEdited: field.control.element instanceof HTMLElement ? field.control.element.dataset.uaEdited === 'true' : false,
          status: 'READY',
          diagnosticReason: 'combobox-value-too-long',
        } as any);
        continue;
      }
    }

    const isManualEntry = (canonicalField.startsWith('consent.') && canonicalField !== 'consent.communications') || canonicalField === 'custom.freeText';
    let outcome: any;
    let diagnosticReason: string | undefined;
    let band = planned.band;

    // ── Deterministic salary promotion ─────────────────────────────────────────
    // Salary-family fields are hard-gated to the review band by getConfidenceBand
    // (a safety default for missing values). But when the user has an explicit
    // salary in their profile, the answer is fully deterministic — the same as
    // email or phone. Forcing review on these produced a popup entry that was
    // never applied ("Detected. Mapped. Never completed."). Promote them to auto
    // ONLY when there is an explicit non-empty profile value AND a high-confidence
    // classification AND a plain text-style control (no risky option mapping).
    const isSalaryFamily = canonicalField === 'preferences.salary' || canonicalField === 'preferences.expectedCTC' || canonicalField === 'employment.currentCTC';
    if (isSalaryFamily && typeof planned.value === 'string' && planned.value.trim() !== '' && planned.prediction.confidence >= 0.90 && (field.control.kind === 'text' || field.control.kind === 'textarea' || field.control.kind === 'combobox')) {
      planned.band = 'auto';
      band = 'auto';
    }

    if (!planned.value && !isManualEntry) {
      // A prediction existed and an answer existed in the profile, but the value
      // could not be mapped onto this control's options (e.g. a 1–5 rating select
      // for a textual technical answer). Do NOT silently skip: surface it for
      // review so the popup shows the REAL question instead of dropping it. Only
      // skip when there was genuinely no answer/resolution to begin with.
      const hasProfileAnswer = Boolean(planned.prediction.recommendedAnswer);
      if (hasProfileAnswer && (field.control.kind === 'select' || field.control.kind === 'radio' || field.control.kind === 'checkbox')) {
        band = 'review';
        outcome = 'mapped';
        diagnosticReason = 'no-matching-option';
      } else {
        band = 'skip';
        outcome = 'skipped';
        diagnosticReason = 'no-answer';
      }
    } else if (isManualEntry) {
      band = 'review';
      outcome = 'mapped';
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

    // A field must only consume a multi-instance index when it actually produced a usable
    // answer. Previously `&&` bound tighter than `||`, so any manual-entry field consumed an
    // index even when it was skipped/diagnostic — shifting subsequent employment/education
    // instances. Group explicitly: consume when (no diagnostic + auto/review) OR (a manual
    // entry that still produced a usable answer, i.e. no diagnostic skip reason).
    if ((!diagnosticReason && (band === 'auto' || band === 'review')) || (isManualEntry && !diagnosticReason)) {
      consumedFields.set(canonicalField, instanceIndex + 1);
    }

    const uselessLabels = ['your answer', 'your email address', 'choose', 'select', 'required'];
    const isUseful = (t?: string) => t && t.length > 1 && !uselessLabels.includes(t.toLowerCase().trim());
    const displayLabel = (isUseful(field.context.questionText) ? field.context.questionText : undefined)
      || canonicalField;

    plannedFills.push({
      fieldId: field.fieldId,
      label: displayLabel!,
      prediction: planned.prediction,
      value: planned.value,
      band: isUserEdited ? 'skip' : band,
      isUserEdited,
      status: isUserEdited ? 'SKIPPED' : (outcome === 'skipped' ? 'SKIPPED' : 'READY'),
      diagnosticReason: isUserEdited ? 'user-edited' : diagnosticReason,
    });
    
    // We set activeFieldId in beginTrace (called in collector), but map loops are synchronous so this works
    // However, since we process fields in bulk, we need to explicitly set activeFieldId for PipelineObserver.
    // Instead of adding a new method, we can just record it directly if we had a setTrace method, 
    // but we can just use a hack: PipelineObserver.beginTrace handles activeFieldId.
    // Wait, the inspector relies on `this.activeFieldId`. Since `planControlFill` was called synchronously earlier,
    // we should have recorded it there. Actually, let's just use `recordFinal` by calling a new method `setActiveFieldId` or we just ignore `activeFieldId` and pass it to `recordFinal`.
    // I will add fieldId to recordFinal in inspector.ts later. For now, just call it.
    PipelineObserver.recordFinal(field.fieldId, canonicalField, planned.prediction.confidence, isUserEdited ? 'SKIP' : (band === 'auto' ? 'AUTO_FILL' : (band === 'review' ? 'REVIEW' : 'SKIP')), 0);
  }

  return plannedFills;
}

export async function applyConfirmedFills(
  fills: Array<Partial<import('../shared/types').PlannedFill> & { fieldId: string; value: string | string[] | boolean }>,
  fields: Array<{ fieldId: string; control: ControlTarget }>,
  onStateChange: (fill: import('../shared/types').PlannedFill) => void
): Promise<Array<{ fieldId: string; previousValue: any; outcome: import('../shared/types').FieldExecutionState; diagnosticReason?: string }>> {
  const results = [];

  for (let fill of fills) {
    fill = { ...fill }; // Clone to mutate state locally and broadcast safely
    const target = fields.find(f => f.fieldId === fill.fieldId);
    if (!target) {
      fill.status = 'FAILED';
      fill.diagnosticReason = 'ELEMENT_REMOVED';
      onStateChange(fill as import('../shared/types').PlannedFill);
      results.push({ fieldId: fill.fieldId, previousValue: null, outcome: fill.status, diagnosticReason: fill.diagnosticReason });
      continue;
    }

    fill.status = 'ATTEMPTING';
    onStateChange(fill as import('../shared/types').PlannedFill);

    try {
      const adapter = getAdapter(target.control);
      if (!adapter) {
        fill.status = 'FAILED';
        fill.diagnosticReason = 'UNSUPPORTED';
        fill.subreason = 'no-adapter';
        onStateChange(fill as import('../shared/types').PlannedFill);
        results.push({ fieldId: fill.fieldId, previousValue: null, outcome: fill.status, diagnosticReason: fill.diagnosticReason });
        continue;
      }
      fill.adapterName = adapter.name;
      
      const el = target.control.element as HTMLInputElement;
      
      // Smart scrolling
      const rect = el.getBoundingClientRect();
      const isInView = rect.top >= 150 && rect.bottom <= (window.innerHeight - 150);
      if (!isInView) {
        el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      
      let prevValue: any = el.value;
      if (target.control.kind === 'checkbox' || target.control.kind === 'radio') {
        prevValue = el.checked;
      } else if (target.control.kind === 'combobox') {
        prevValue = getComboboxDisplayValue(el);
      }

      fill.attemptNumber = 1;
      const startTime = performance.now();
      const applied = adapter.apply(target.control, Array.isArray(fill.value) ? fill.value[0] : fill.value);
      
      if (applied) {
        fill.status = 'VERIFYING';
        onStateChange(fill as import('../shared/types').PlannedFill);
        
        let valueToVerify = Array.isArray(fill.value) ? fill.value[0] : fill.value;
        let verification = await adapter.verify(target.control, valueToVerify);

        if (verification.outcome === 'FAILED' && adapter.retryApply) {
          fill.attemptNumber = 2;
          onStateChange(fill as import('../shared/types').PlannedFill);
          const retried = await adapter.retryApply(target.control, valueToVerify);
          if (retried) {
            verification = await adapter.verify(target.control, valueToVerify);
          }
        }

        fill.status = verification.outcome;
        fill.diagnosticReason = verification.diagnosticReason;
        fill.expectedValue = verification.expectedValue;
        fill.actualDOMValue = verification.actualDOMValue;
        fill.rawDOMValue = verification.rawDOMValue;
        fill.normalizedDOMValue = verification.normalizedDOMValue;
        
        onStateChange(fill as import('../shared/types').PlannedFill);
        
        const executionTimeMs = performance.now() - startTime;
        PipelineObserver.recordExecution(fill.fieldId, {
          adapter: adapter.name,
          retries: fill.attemptNumber - 1,
          expectedValue: fill.expectedValue || '',
          rawDOMValue: fill.rawDOMValue || '',
          normalizedDOMValue: fill.normalizedDOMValue || '',
          timeMs: executionTimeMs,
          failureReason: fill.diagnosticReason
        });
        results.push({ fieldId: fill.fieldId, previousValue: prevValue, outcome: fill.status, diagnosticReason: fill.diagnosticReason as string });
        
        if (fill.status === 'VERIFIED_SUCCESS') {
          el.classList.add('ua-auto-fill');
          el.style.outline = '2px solid #22c55e';
          await new Promise(resolve => setTimeout(resolve, 150));
        } else {
          el.classList.add('ua-verify-failed');
          el.style.outline = '2px solid #f97316';
          el.dispatchEvent(new CustomEvent('ua:fill-verification', { bubbles: true, detail: { status: 'failed', reason: fill.diagnosticReason ?? 'unknown' } }));
        }
      } else {
         fill.status = 'FAILED';
         fill.diagnosticReason = 'EXCEPTION';
         fill.subreason = 'apply-returned-false';
         onStateChange(fill as import('../shared/types').PlannedFill);
         results.push({ fieldId: fill.fieldId, previousValue: prevValue, outcome: fill.status, diagnosticReason: fill.diagnosticReason });
      }
    } catch (err: any) {
      fill.status = 'FAILED';
      fill.diagnosticReason = 'EXCEPTION';
      fill.subreason = err.message || String(err);
      onStateChange(fill as import('../shared/types').PlannedFill);
      results.push({ fieldId: fill.fieldId, previousValue: null, outcome: fill.status, diagnosticReason: 'exception' });
      console.warn(`[Universal Autofill] Error applying field ${fill.fieldId}:`, err);
    }
  }

  return results;
}

export function analyzeControls(fields: Array<{ fieldId: string; context: ExtractedQuestion }>, profile: ProfileRecord) {
  return fields.map((field) => {
    PipelineObserver.setActiveTrace(field.fieldId);
    return {
      fieldId: field.fieldId,
      prediction: analyzeField(field.context, profile),
    };
  });
}
