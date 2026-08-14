import type { FieldContext } from '../shared/types';
import type { ControlTarget, ControlKind } from './controls';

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

function getLabelForField(field: HTMLElement): string | undefined {
  if ('id' in field && field.id) {
    const label = field.ownerDocument.querySelector(`label[for="${escapeAttributeValue(field.id)}"]`);
    if (label?.textContent) return label.textContent.trim();
  }
  const parentLabel = field.closest('label');
  if (parentLabel?.textContent) return parentLabel.textContent.trim();
  
  const prev = field.previousElementSibling;
  if (prev && (prev.tagName.toLowerCase() === 'label' || prev.className.includes('label') || prev.className.includes('title'))) {
    return prev.textContent?.trim();
  }
  // If it's a short text block, it's likely a label
  if (prev && prev.textContent && prev.textContent.trim().length < 200 && !prev.matches('input, select, textarea, button')) {
    return prev.textContent?.trim();
  }
  const prevPrev = prev?.previousElementSibling;
  if (prevPrev && (prevPrev.tagName.toLowerCase() === 'label' || prevPrev.className.includes('label') || prevPrev.className.includes('title'))) {
    return prevPrev.textContent?.trim();
  }
  
  // Custom controls often contain their own label text
  const role = field.getAttribute('role');
  const isCustomCheckable = role === 'radio' || role === 'checkbox' || field.classList.contains('chip');
  if (!(field instanceof HTMLInputElement) && !(field instanceof HTMLSelectElement) && !(field instanceof HTMLTextAreaElement) && !isCustomCheckable) {
     if (field.textContent && field.textContent.trim().length > 0) {
        return field.textContent.trim();
     }
  }

  // Check parent's previous sibling (common in grid layouts)
  const parentPrev = field.parentElement?.previousElementSibling;
  if (parentPrev && (parentPrev.tagName.toLowerCase() === 'label' || parentPrev.className.includes('label') || parentPrev.className.includes('title'))) {
    return parentPrev.textContent?.trim();
  }
  if (parentPrev && parentPrev.textContent && parentPrev.textContent.trim().length < 200 && !parentPrev.matches('input, select, textarea, button')) {
    return parentPrev.textContent?.trim();
  }

  // Next, look in the closest common wrappers
  const wrapper = field.closest('.b24-form-field, .form-group, .field-wrapper, .field-container, .input-group');
  if (wrapper) {
    const titleEl = wrapper.querySelector('.title, .label, label, [class*="title"], [class*="label"]');
    if (titleEl && titleEl.textContent && !titleEl.contains(field)) {
      return titleEl.textContent.trim();
    }
  }

  // Heading-based detection (Google Forms, Typeform, and similar modern form builders)
  // These use [role="heading"] or semantic heading elements inside question cards.
  let ancestor = field.parentElement;
  let headingDepth = 0;
  while (ancestor && ancestor.tagName !== 'BODY' && headingDepth < 10) {
    const heading = ancestor.querySelector('[role="heading"], h1, h2, h3, h4, .M7eMe, .ho225b');
    if (heading && !heading.contains(field)) {
      let text = heading.textContent?.replace(/\*/g, '').trim();
      if (text && text.length > 1 && text.length < 250) {
        return text;
      }
    }
    ancestor = ancestor.parentElement;
    headingDepth++;
  }

  return undefined;
}

function getOptionTexts(field: HTMLElement): string[] | undefined {
  if (field instanceof HTMLSelectElement) {
    return Array.from(field.options).map((option) => option.textContent?.trim() ?? '').filter(Boolean);
  }

  if (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) {
    const groupName = field.name;
    const selector = groupName ? `input[name="${escapeAttributeValue(groupName)}"]` : `input[type="${field.type}"]`;
    const group = Array.from(document.querySelectorAll(selector)) as HTMLInputElement[];
    return group
      .map((item) => {
        const label = item.closest('label')?.textContent?.trim();
        const siblingLabel = item.id ? document.querySelector(`label[for="${item.id}"]`)?.textContent?.trim() : undefined;
        return label || siblingLabel || item.value || '';
      })
      .filter(Boolean);
  }

  // Support for custom radio/checkbox groups (e.g. .chip or role="radio")
  const role = field.getAttribute('role');
  const isCustom = role === 'radio' || role === 'checkbox' || field.classList.contains('chip');
  if (isCustom) {
     let container = field.parentElement;
     while (container && container !== document.body) {
        const type = field.classList.contains('chip') ? '.chip' : `[role="${role}"]`;
        const group = Array.from(container.querySelectorAll(type));
        if (group.length > 1) {
           return group.map(item => item.textContent?.trim() ?? '').filter(Boolean);
        }
        container = container.parentElement;
     }
     return [field.textContent?.trim() ?? ''];
  }

  return undefined;
}

function getBestParentText(field: HTMLElement): string | undefined {
  // If aria-labelledby is set, extractContext will resolve it directly — skip DOM crawl.
  if (field.getAttribute('aria-labelledby')) return undefined;

  const junkTexts = [
    'this is a required question', 'required', 'your answer', 'your email address',
    'choose', 'select', 'pick one', 'select one', 'select all that apply',
    'please fill out this field', 'this field is required',
  ];

  let container: HTMLElement | null = field.parentElement;
  let depth = 0;
  
  while (container && container.tagName !== 'BODY' && depth < 10) {
    // Collect only direct children text nodes or short non-input children
    for (const child of Array.from(container.children)) {
      if (child.contains(field)) continue; // Skip the branch containing the input
      if (child.matches('input, select, textarea, button, [role="radio"], [role="checkbox"], [role="combobox"]')) continue;
      const childText = (child as HTMLElement).textContent?.replace(/\s+/g, ' ').trim();
      // Only use it if it's a short label-like piece of text (< 120 chars) and not junk
      if (childText && childText.length > 2 && childText.length < 120) {
        const normalized = childText.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
        if (!junkTexts.includes(normalized)) {
          return childText;
        }
      }
    }
    container = container.parentElement;
    depth++;
  }
  return undefined;
}

function getGroupLabel(field: HTMLElement): string | undefined {
  const isNative = field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox');
  const role = field.getAttribute('role');
  const isCustom = role === 'radio' || role === 'checkbox';
  
  // First: check aria-labelledby on the field itself
  const fieldAriaLabelledBy = field.getAttribute('aria-labelledby');
  if (fieldAriaLabelledBy) {
    const ids = fieldAriaLabelledBy.split(/\s+/);
    const texts = ids.map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean);
    if (texts.length > 0) return texts.join(' ');
  }

  if (isNative || isCustom || field.classList.contains('chip')) {
    const type = isNative ? (field as HTMLInputElement).type : role;
    let container = field.parentElement;
    while (container && container !== document.body) {
      // Check if this container has aria-labelledby (Google Forms pattern)
      const containerAriaLabelledBy = container.getAttribute('aria-labelledby');
      if (containerAriaLabelledBy) {
        const ids = containerAriaLabelledBy.split(/\s+/);
        const texts = ids.map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean);
        if (texts.length > 0) return texts.join(' ');
      }
      
      const radios = container.querySelectorAll(`input[type="${type}"], [role="${type}"], .chip`);
      if (radios.length > 1) {
        // We found the group container!
        // Look for a sibling before the group that is a SHORT label (not a big blob)
        const prev = container.previousElementSibling;
        if (prev && prev.textContent) {
          const t = prev.textContent.trim();
          if (t.length > 3 && t.length < 120) return t;
        }
        if (container.parentElement) {
          const parentPrev = container.parentElement.previousElementSibling;
          if (parentPrev && parentPrev.textContent) {
            const t = parentPrev.textContent.trim();
            if (t.length > 3 && t.length < 120) return t;
          }
        }
        // Heading-based detection for Google Forms card questions
        const heading = container.querySelector('[role="heading"], h1, h2, h3, h4, .M7eMe, .ho225b') || container.parentElement?.querySelector('[role="heading"], h1, h2, h3, h4, .M7eMe, .ho225b');
        if (heading && !heading.contains(field)) {
          const ht = heading.textContent?.replace(/\*/g, '').trim();
          if (ht && ht.length > 1 && ht.length < 250) return ht;
        }
        
        break;
      }
      container = container.parentElement;
    }
  }
  return undefined;
}

function getSectionHeading(field: HTMLElement): string | undefined {
  const container = field.closest('form, fieldset, section');
  const heading = container?.querySelector('h1, h2, h3, h4, legend');
  return heading?.textContent?.trim() ?? undefined;
}

function extractContext(field: HTMLElement): FieldContext {
  const role = field instanceof HTMLInputElement ? (field.getAttribute('role') ?? undefined) : undefined;
  const list = field instanceof HTMLInputElement ? (field.getAttribute('list') ?? undefined) : undefined;
  const hasAutocomplete = role === 'combobox' || Boolean(list);
  const isRadioGroup = (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) || role === 'radio' || role === 'checkbox' || field.classList.contains('chip');
  
  let ariaLabel = field.getAttribute('aria-label') ?? undefined;
  const ariaLabelledBy = field.getAttribute('aria-labelledby');
  if (!ariaLabel && ariaLabelledBy) {
    // aria-labelledby can have multiple IDs separated by spaces
    const ids = ariaLabelledBy.split(/\s+/);
    const labelTexts = ids.map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean);
    if (labelTexts.length > 0) {
      ariaLabel = labelTexts.join(' ');
    }
  }

  return {
    label: (isRadioGroup ? getGroupLabel(field) : getLabelForField(field)) || getGroupLabel(field) || getLabelForField(field) || ariaLabel,
    placeholder: field.getAttribute('placeholder') ?? undefined,
    ariaLabel: ariaLabel,
    nearbyText: getGroupLabel(field) || getBestParentText(field),
    sectionHeading: getSectionHeading(field),
    nameAttr: (field as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).name || undefined,
    idAttr: field.id || undefined,
    fieldType: field.tagName.toLowerCase(),
    options: field instanceof HTMLSelectElement || field instanceof HTMLInputElement || field.classList.contains('chip') || role === 'radio' || role === 'checkbox' ? getOptionTexts(field) : undefined,
    hasAutocomplete,
  };
}

function shouldSkipField(element: HTMLElement) {
  // Phase 2 Closeout (Part 2): Never autofill a field the user has manually touched.
  if (element.dataset.uaEdited === 'true') return true;

  // Ignore phantom/hidden fields that the user can't actually see
  // Exception: Radio buttons and checkboxes are often visually hidden (opacity 0 or 0x0) and styled via their labels!
  const role = element.getAttribute('role');
  const isCheckable = 
    (element instanceof HTMLInputElement && (element.type === 'radio' || element.type === 'checkbox')) ||
    role === 'radio' || role === 'checkbox' || element.classList.contains('chip');

  const name = (element as any).name?.toLowerCase() || '';
  const id = element.id.toLowerCase();
  const nearby = element.parentElement?.textContent?.toLowerCase() || '';
  
  if (name.includes('gender') || id.includes('gender') || nearby.includes('gender')) {
     const style = window.getComputedStyle(element);
     const rect = element.getBoundingClientRect();
     console.log(`[Universal Autofill] Gender field debug! tag: ${element.tagName}, type: ${(element as any).type}, isCheckable: ${isCheckable}, display: ${style.display}, opacity: ${style.opacity}, w/h: ${rect.width}x${rect.height}, HTML: ${element.outerHTML.slice(0, 100)}`);
  }
    
  if (!isCheckable) {
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return true;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return true;
  }

  if (element instanceof HTMLInputElement) {
    const type = element.type.toLowerCase();
    if (['submit', 'button', 'reset', 'file', 'hidden', 'image', 'password', 'search'].includes(type)) return true;
  }

  // Filter out common junk fields like cookie consent banners or search bars
  const label = getLabelForField(element)?.toLowerCase() || '';
  
  if (name.includes('cookie') || id.includes('cookie') || label.includes('cookie')) return true;
  // Removed overly aggressive search filtering because modern comboboxes often use "search" internally.
  // Instead, rely on `type="search"` (handled above) or `role="search"` (handled below) for real search bars.

  // Filter out fields inside known junk containers
  const container = element.closest('#onetrust-consent-sdk, .cookie-banner, #cookie-banner, .search-container, form[role="search"]');
  if (container) return true;

  return false;
}

function fieldSignature(element: HTMLElement, _index?: number) {
  const parts = [element.id, (element as any).name, element.getAttribute('placeholder'), element.getAttribute('aria-label')]
    .filter(Boolean)
    .join(':');
  if (parts) return `field:${parts}`;

  let generated = generatedFieldIds.get(element);
  if (!generated) {
    generated = `generated:${++generatedFieldSequence}`;
    generatedFieldIds.set(element, generated);
  }
  return generated;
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

export function collectTargets(root: Document | Element = document): Array<{ fieldId: string; context: FieldContext; control: ControlTarget }> {
  const elements = getDeepElements(root, 'input, textarea, select, [role="checkbox"], [role="radio"], [role="combobox"], .chip');
  
  const radioFields = elements.filter(el => 
    (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) || 
    el.getAttribute('role') === 'radio' || 
    el.getAttribute('role') === 'checkbox' ||
    el.classList.contains('chip')
  );
  console.log(`[Universal Autofill] Found ${radioFields.length} checkable elements in initial DOM query:`, radioFields);

  const seenGroups = new Set<string | HTMLElement>();
  const fields = elements
    .filter((element): element is HTMLElement =>
      element instanceof HTMLElement
    )
    .filter((element) => !shouldSkipField(element))
    .map((element) => ({
      fieldId: fieldSignature(element),
      context: extractContext(element as any),
      control: {
        element,
        kind: getControlKind(element),
        label: getLabelForField(element),
        options: element instanceof HTMLSelectElement || element instanceof HTMLInputElement || element.classList.contains('chip') || element.getAttribute('role') === 'radio' || element.getAttribute('role') === 'checkbox' ? getOptionTexts(element) : undefined,
        hasAutocomplete: element instanceof HTMLInputElement && (element.getAttribute('role') === 'combobox' || Boolean(element.getAttribute('list'))),
      },
    }))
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
        context: { label: 'Inaccessible Iframe', fieldType: 'iframe' },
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
      const iframeFieldId = fieldSignature(el, iframeFieldIndex++);

      // Get label scoped to iframe document
      const iframeLabelEl = el.id ? iDoc.querySelector(`label[for="${el.id}"]`) : null;
      const iframeLabel = iframeLabelEl?.textContent?.trim()
        ?? el.closest('label')?.textContent?.trim()
        ?? undefined;

      // Get options scoped to iframe
      let iframeOptions: string[] | undefined;
      if (el instanceof HTMLSelectElement) {
        iframeOptions = Array.from(el.options).map(o => o.textContent?.trim() ?? '').filter(Boolean);
      }

      const iframeContainer = el.closest('div, li, section, fieldset, form');
      const iframeNearby = iframeContainer?.textContent?.trim().slice(0, 260);
      const iframeSectionEl = el.closest('form, fieldset, section');
      const iframeSectionHeading = iframeSectionEl?.querySelector('h1,h2,h3,h4,legend')?.textContent?.trim();

      fields.push({
        fieldId: `iframe:${iframeFieldId}`,
        context: {
          label: iframeLabel,
          placeholder: el.getAttribute('placeholder') ?? undefined,
          ariaLabel: el.getAttribute('aria-label') ?? undefined,
          nearbyText: iframeNearby,
          sectionHeading: iframeSectionHeading,
          fieldType: el.tagName.toLowerCase(),
          options: iframeOptions,
        },
        control: {
          element: el,
          kind: getControlKind(el),
          label: iframeLabel,
          options: iframeOptions,
          hasAutocomplete: el instanceof HTMLInputElement && (el.getAttribute('role') === 'combobox' || Boolean(el.getAttribute('list'))),
        },
      });
    }
  }

  console.log('[Universal Autofill] Final collected targets:', fields);
  return fields;
}

export function getFieldSignatureFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, index: number) {
  return fieldSignature(element, index);
}

export function getFieldContextFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return extractContext(element);
}

export function isSkippableField(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return shouldSkipField(element);
}

export function getOptionTextsForField(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return element instanceof HTMLSelectElement || element instanceof HTMLInputElement ? getOptionTexts(element as HTMLSelectElement | HTMLInputElement) : undefined;
}

export function getFieldLabelFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return getLabelForField(element);
}

export function getControlKindFromElement(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  return getControlKind(element);
}
