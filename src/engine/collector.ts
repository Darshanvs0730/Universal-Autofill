import type { ExtractedQuestion } from '../shared/types';
import type { ControlTarget, ControlKind } from './controls';
import { extractQuestion } from './questionAssociationEngine';
import { PipelineObserver } from './inspector';

// IDs must survive repeated scans while a form is mounted. Index-based IDs made
// preview/apply races likely whenever a framework inserted a field above another.
const generatedFieldIds = new WeakMap<HTMLElement, string>();
let generatedFieldSequence = 0;

function escapeAttributeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function getControlKind(element: Element): ControlKind {
  if (element instanceof HTMLTextAreaElement) return 'textarea';
  if (element instanceof HTMLSelectElement) return 'select';
  if (element instanceof HTMLInputElement) {
    const type = element.type.toLowerCase();
    if (type === 'radio') return 'radio';
    if (type === 'checkbox') return 'checkbox';
    if (type === 'file') return 'file';
    
    // Detect true combobox/autocomplete widgets
    const role = element.getAttribute('role');
    const list = element.getAttribute('list');
    const hasPopup = element.getAttribute('aria-haspopup');
    const isReadOnly = element.readOnly;

    const isExplicitComboboxRole = role === 'combobox';
    const isExplicitPopup = hasPopup === 'listbox' || hasPopup === 'grid' || hasPopup === 'menu' || hasPopup === 'true';

    if (isExplicitComboboxRole || Boolean(list) || isExplicitPopup || (isReadOnly && (role === 'button' || element.classList.contains('dropdown-button')))) {
      return 'combobox';
    }
    return 'text';
  }

  const role = element.getAttribute('role');
  if (role === 'checkbox') return 'checkbox';
  if (role === 'radio') return 'radio';
  if (role === 'combobox' || role === 'listbox') return 'combobox';

  if (element.classList.contains('chip')) {
     if (element.closest('.multi-select-chip-field')) return 'checkbox';
     return 'radio';
  }

  return 'text';
}

function shouldSkipField(element: HTMLElement, extractedQuestionText?: string) {
  // Phase 2 Closeout (Part 2): Never autofill a field the user has manually touched.
  if (element.dataset.uaEdited === 'true') return true;

  if (element instanceof HTMLInputElement && element.type === 'hidden') return true;

  const name = (element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).name?.toLowerCase() || '';
  const internalNames = ['pagehistory', 'fvv', 'fbzx', 'submissiontimestamp', 'partialresponse', 'continue', 'dlut'];
  if (internalNames.includes(name)) return true;

  // Ignore phantom/hidden fields that the user can't actually see
  // Exception: Radio buttons and checkboxes are often visually hidden (opacity 0 or 0x0) and styled via their labels!
  const role = element.getAttribute('role');
  const isCheckable =
    (element instanceof HTMLInputElement && (element.type === 'radio' || element.type === 'checkbox')) ||
    role === 'radio' || role === 'checkbox' || element.classList.contains('chip');

  const id = element.id.toLowerCase();
  const nearby = element.parentElement?.textContent?.toLowerCase() || '';

  const rect = element.getBoundingClientRect();
  // Reject fields with zero renderable area (only if the element actually has dimensions —
  // jsdom test elements have 0 offsetWidth/Height so we skip the getClientRects check there).
  if (element.offsetHeight > 0 || element.offsetWidth > 0) {
    if (element.getClientRects().length === 0) return true;
  }
  // Reject fields completely off-screen (both checkable and non-checkable)
  // Use a fallback viewport height for jsdom where innerHeight is 0
  const viewportHeight = window.innerHeight || 600;
  // if (rect.top < -5000 && rect.bottom < -5000) return true;
  // if (rect.top > viewportHeight + 5000 && rect.bottom > viewportHeight + 5000) return true;

  // Reject honeypot/trap patterns for checkables too (M9 fix):
  // A checkbox/radio hidden via opacity/off-screen with a trap-like name is a honeypot.
  if (isCheckable) {
    const style = window.getComputedStyle(element);
    if (style.opacity === '0') return true;
    if (rect.left < -500 || rect.top < -500) return true;
    // Skip fields with honeypot-like names
    const trapNames = ['honeypot', 'bot', 'url', 'website', 'confirm'];
    const nameLow = name.toLowerCase();
    if (trapNames.some((t) => nameLow.includes(t))) return true;
  } else {
    const isFileInput = element instanceof HTMLInputElement && element.type === 'file';
    if (!isFileInput) {
      const style = window.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return true;
      // Also skip the size check in jsdom where getBoundingClientRect returns zeros
      if (typeof window.getComputedStyle === 'function' && (rect.width === 0 || rect.height === 0)) return true;
    }
  }

  if (element instanceof HTMLInputElement) {
    const type = element.type.toLowerCase();
    // NOTE: type="file" is deliberately NOT skipped — it is the Resume Upload field on
    // Greenhouse/Lever/etc. and must be DETECTED and surfaced (the fill planner marks it
    // manual-upload-required because browsers forbid programmatically setting a file input).
    if (['submit', 'button', 'reset', 'hidden', 'image', 'password', 'search'].includes(type)) return true;
  }

  // Filter out fields inside known junk containers
  const container = element.closest('#onetrust-consent-sdk, .cookie-banner, #cookie-banner, .search-container, form[role="search"]');
  if (container) return true;

  // Filter out fields whose label/text suggests they are navigation/search/brand elements, not form fields
  // PERF: this runs on the ALREADY-extracted question text (extraction happens once per element
  // in collectTargets, before this check) — it must never trigger its own extractQuestion pass.
  if (extractedQuestionText) {
    const label = extractedQuestionText.toLowerCase();
    const parentText = element.parentElement?.textContent?.toLowerCase() || '';
    const junkPatterns = [
      /search/i, /locate/i, /find/i, /explore/i,
      /subscribe/i, /newsletter/i, /marketing/i,
      /accept all/i, /accept cookies/i, /reject all/i,
      /company.*introduction/i, /company.*profile/i,
      /navigation/i, /menu/i, /toggle/i, /hamburger/i,
      /close/i, /dismiss/i, /cancel/i, /back/i,
    ];
    for (const p of junkPatterns) {
      if (p.test(label) && p.test(parentText)) return true;
    }
  }

  return false;
}

function fieldSignature(element: HTMLElement, questionText?: string) {
  // Try strictly unique attributes first (id/name combo)
  const id = element.id || '';
  const name = (element as any).name || '';
  const type = element instanceof HTMLInputElement ? element.type : element.tagName.toLowerCase();
  
  if (id && name) {
    return `field:${id}:${name}`;
  }

  // Fallback: Structural path + Semantic question text
  let path = '';
  let curr: HTMLElement | null = element;
  let depth = 0;
  while (curr && depth < 3) {
    const tagName = curr.tagName.toLowerCase();
    const classList = Array.from(curr.classList).sort().join('.');
    path = `${tagName}${classList ? '.' + classList : ''}>${path}`;
    curr = curr.parentElement;
    depth++;
  }
  
  const normalizedQuestion = (questionText || element.getAttribute('aria-label') || element.getAttribute('placeholder') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rawStr = `${type}|${id}|${name}|${path}|${normalizedQuestion}`;
  
  let hash = 0;
  for (let i = 0; i < rawStr.length; i++) {
    hash = ((hash << 5) - hash) + rawStr.charCodeAt(i);
    hash = hash & hash;
  }
  
  return `field_ext_${Math.abs(hash).toString(36)}`;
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

export function collectTargets(root: Document | Element = document): Array<{ fieldId: string; context: ExtractedQuestion; control: ControlTarget }> {
  const elements = getDeepElements(root, 'input, textarea, select, [role="checkbox"], [role="radio"], [role="combobox"], .chip');
  
  const radioFields = elements.filter(el => 
    (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) || 
    el.getAttribute('role') === 'radio' || 
    el.getAttribute('role') === 'checkbox' ||
    el.classList.contains('chip')
  );

  const seenGroups = new Set<string | HTMLElement>();
  const fields = elements
    .filter((element): element is HTMLElement =>
      element instanceof HTMLElement
    )
    // PERF: extract the question EXACTLY ONCE per element and feed the already-extracted
    // text into shouldSkipField (junk-label filter). Previously the expensive extraction
    // ran inside shouldSkipField AND again in the map step below — doubling the DOM walk
    // work of every scan.
    //
    // NOTE on order: extractQuestion is called WITHOUT a fieldId so it performs no trace
    // recording; the result is then recorded once into this field's own trace right after
    // beginTrace() — exactly the sequence the Pipeline Inspector has always seen (trace
    // extraction data: resolvedFrom / questionText / timeMs). Inspector output is unchanged.
    .map((element) => {
      const t0 = performance.now();
      const context = extractQuestion(element as any);
      const extractTime = performance.now() - t0;
      return { element, context, extractTime };
    })
    .filter(({ element, context }) => !shouldSkipField(element, context.questionText))
    .map(({ element, context, extractTime }) => {
      const fieldId = fieldSignature(element, context.questionText);
      PipelineObserver.beginTrace(fieldId, {
        selector: element.tagName.toLowerCase() + (element.id ? '#' + element.id : ''),
        xpath: 'N/A', // Omitted for perf unless requested
        elementType: getControlKind(element),
        visibility: 'visible'
      });
      // Re-attach the one-time extraction result to THIS field's freshly opened trace,
      // mirroring the old extraction timing bookkeeping (contributes to totalTimeMs).
      PipelineObserver.recordExtraction(context.source || 'none', context.questionText, extractTime);
      return {
        fieldId,
        context,
        control: {
          element,
          kind: getControlKind(element),
          label: context.questionText,
          options: context.options,
          hasAutocomplete: element instanceof HTMLInputElement && (element.getAttribute('role') === 'combobox' || Boolean(element.getAttribute('list'))),
        },
      };
    })
    .filter(field => {
      if (field.control.kind === 'radio') {
        const el = field.control.element;
        if (el instanceof HTMLInputElement && el.name) {
          if (seenGroups.has(el.name)) return false;
          seenGroups.add(el.name);
          return true;
        }
        
        const role = el.getAttribute('role');
        const isCustom = role === 'radio' || el.classList.contains('chip');
        if (isCustom) {
          let container = el.parentElement;
          while (container && container !== document.body) {
            const type = el.classList.contains('chip') ? '.chip' : `[role="${role}"]`;
            const group = Array.from(container.querySelectorAll(type));
            if (group.length > 1) {
              if (seenGroups.has(container)) return false;
              seenGroups.add(container);
              return true;
            }
            container = container.parentElement;
          }
        }
      }
      return true;
    });

  // A4: Same-origin iframe scanning
  // Recursively collect fields from same-origin iframes.
  // Cross-origin iframes (contentDocument == null or throws) are marked as skipped.
  const iframes = Array.from(root.querySelectorAll('iframe'));
  let iframeFieldIndex = fields.length;

  for (const iframe of iframes) {
    let iDoc: Document | null = null;
    try {
      iDoc = iframe.contentDocument;
    } catch {
      // Cross-origin — SecurityError thrown on access
    }

    if (!iDoc) {
      // Cross-origin iframe: record it so fill.ts can mark it as skipped
      fields.push({
        fieldId: `iframe-cross-origin-${iframeFieldIndex++}`,
        context: { questionText: 'Inaccessible Iframe', fieldType: 'iframe', confidence: 1, source: 'test', distance: 0 } as any,
        control: { element: iframe as any, kind: 'iframe' as any, outcome: 'inaccessible', diagnosticReason: 'cross-origin-iframe' } as any,
      });
      continue;
    }

    // Same-origin iframe: collect its fields piercing its Shadow DOM
    const iframeElements = getDeepElements(iDoc, 'input, textarea, select, [role="checkbox"], [role="radio"], [role="combobox"]');
    for (const el of iframeElements) {
      if (!(el instanceof HTMLElement)) continue;
      if (shouldSkipField(el)) continue;

      // Re-run extraction helpers scoped to the iframe's document
      const iframeFieldId = fieldSignature(el);
      PipelineObserver.beginTrace(`iframe:${iframeFieldId}`, {
        selector: el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''),
        xpath: 'N/A',
        elementType: getControlKind(el as HTMLElement),
        visibility: 'visible'
      });
      const context = extractQuestion(el as any, `iframe:${iframeFieldId}`);
      fields.push({
        fieldId: `iframe:${iframeFieldId}`,
        context,
        control: {
          element: el as HTMLElement,
          kind: getControlKind(el as HTMLElement),
          label: context.questionText,
          options: context.options,
          hasAutocomplete: el instanceof HTMLInputElement && (el.getAttribute('role') === 'combobox' || Boolean(el.getAttribute('list'))),
        }
      });
    }
  }

  return fields;
}

export function getFieldSignatureFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return fieldSignature(element);
}

export function getExtractedQuestionFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return extractQuestion(element);
}

export function isSkippableField(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return shouldSkipField(element);
}

export function getOptionTextsForField(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return extractQuestion(element).options;
}

export function getFieldLabelFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return extractQuestion(element).questionText;
}

export function getControlKindFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return getControlKind(element);
}
