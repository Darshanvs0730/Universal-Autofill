import type { ExtractedQuestion } from '../shared/types';
import { PipelineObserver } from './inspector';

function cleanText(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  const cleaned = text.replace(/\*/g, '').trim();
  if (cleaned.length < 2 || cleaned.length > 250) return undefined;
  return cleaned;
}

function escapeAttributeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Extracts the core human question associated with a DOM element.
 * Follows a strict 15-step fallback hierarchy.
 */
export function extractQuestion(field: HTMLElement, fieldId?: string): ExtractedQuestion {
  const t0 = performance.now();
  // We'll collect fallback metadata as we traverse, but the primary goal is finding the question text.
  let questionText = '';
  let source = '';
  let distance = 0;
  let confidence = 0;

  const tryMatch = (text: string | undefined, src: string, dist: number, conf: number) => {
    if (text && conf > confidence) {
      questionText = text;
      source = src;
      distance = dist;
      confidence = conf;
    }
  };

  const isCheckable = (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) || field.getAttribute('role') === 'radio' || field.getAttribute('role') === 'checkbox';

  // 1. Explicit Label
  if ('id' in field && field.id) {
    const rootNode = field.getRootNode() as Document | ShadowRoot;
    const queryTarget = 'querySelector' in rootNode ? rootNode : field.ownerDocument;
    const label = queryTarget.querySelector(`label[for="${escapeAttributeValue(field.id)}"]`);
    if (!isCheckable) tryMatch(cleanText(label?.textContent), 'explicit-label', 1, 0.99);
  }
  const parentLabel = field.closest('label');
  if (!isCheckable) tryMatch(cleanText(parentLabel?.textContent), 'parent-label', 1, 0.99);

  // 2. aria-labelledby
  const ariaLabelledBy = field.getAttribute('aria-labelledby');
  if (ariaLabelledBy) {
    const ids = ariaLabelledBy.split(/\s+/);
    const rootNode = field.getRootNode() as Document | ShadowRoot;
    const labelTexts = ids.map(id => {
      if ('getElementById' in rootNode) return rootNode.getElementById(id)?.textContent?.trim();
      return field.ownerDocument.getElementById(id)?.textContent?.trim();
    }).filter(Boolean);
    if (labelTexts.length > 0) {
      tryMatch(cleanText(labelTexts.join(' ')), 'aria-labelledby', 1, 0.98);
    }
  }

  // 3. aria-label
  if (!isCheckable) tryMatch(cleanText(field.getAttribute('aria-label')), 'aria-label', 1, 0.95);

  // 4. placeholder
  tryMatch(cleanText(field.getAttribute('placeholder')), 'placeholder', 1, 0.90);

  // 5. previous sibling (often a label or title div)
  let prev = field.previousElementSibling;
  if (prev && !prev.matches('input, select, textarea, button')) {
    tryMatch(cleanText(prev.textContent), 'previous-sibling', 1, 0.85);
  }
  let prevPrev = prev?.previousElementSibling;
  if (prevPrev && !prevPrev.matches('input, select, textarea, button')) {
    tryMatch(cleanText(prevPrev.textContent), 'previous-sibling-2', 2, 0.80);
  }

  // 6. nearest text node / best parent text
  const junkTexts = ['this is a required question', 'required', 'choose', 'select', 'select one', 'this field is required', 'your answer', 'your email address'];
  let container = field.parentElement;
  let depth = 1;
  while (container && container.tagName !== 'BODY' && depth <= 3) {
    for (const child of Array.from(container.children)) {
      if (child.contains(field)) continue;
      if (child.matches('input, select, textarea, button, [role="radio"], [role="checkbox"]')) continue;
      const t = cleanText(child.textContent?.replace(/\s+/g, ' '));
      if (t) {
        const normalized = t.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
        if (!junkTexts.includes(normalized)) {
          tryMatch(t, 'nearest-text-node', depth, Math.max(0.75 - (depth * 0.05), 0));
        }
      }
    }
    container = container.parentElement;
    depth++;
  }

  // 7. nearest field wrapper (generic wrappers)
  const wrapper = field.closest('.b24-form-field, .form-group, .field-wrapper, .field-container, .input-group');
  if (wrapper) {
    const titleEl = wrapper.querySelector('.title, .label, label, [class*="title"], [class*="label"]');
    if (titleEl && !titleEl.contains(field)) {
      tryMatch(cleanText(titleEl.textContent), 'nearest-field-wrapper', 2, 0.70);
    }
  }

  // 8. previous heading
  let ancestor = field.parentElement;
  let hDepth = 1;
  while (ancestor && ancestor.tagName !== 'BODY' && hDepth <= 5) {
    const heading = ancestor.querySelector('[role="heading"], h1, h2, h3, h4');
    if (heading && !heading.contains(field)) {
      tryMatch(cleanText(heading.textContent), 'previous-heading', hDepth, 0.65);
    }
    ancestor = ancestor.parentElement;
    hDepth++;
  }

  // 9. section title (Google forms card heading etc)
  const card = field.closest('[role="listitem"], .geS5n');
  if (card) {
    const heading = card.querySelector('[role="heading"], .M7eMe');
    if (heading && !heading.contains(field)) {
      tryMatch(cleanText(heading.textContent), 'section-title', 2, 0.95); // High confidence for Google forms
    }
  }

  // 10. fieldset legend
  const fieldset = field.closest('fieldset');
  if (fieldset) {
    const legend = fieldset.querySelector('legend');
    if (legend) {
      tryMatch(cleanText(legend.textContent), 'fieldset-legend', 2, 0.85);
    }
  }

  // 11. parent container
  if (field.parentElement && !field.parentElement.matches('label')) {
    tryMatch(cleanText(field.parentElement.textContent), 'parent-container', 1, 0.50);
  }

  // 12. Greenhouse wrapper
  const ghWrapper = field.closest('.field');
  if (ghWrapper) {
    const ghLabel = ghWrapper.querySelector('label');
    if (ghLabel) {
      // Greenhouse labels contain both the question and a hidden required asterisk, and sometimes a sub-description.
      // The direct text nodes of the label usually hold the question.
      let text = '';
      for (const node of Array.from(ghLabel.childNodes)) {
        if (node.nodeType === Node.TEXT_NODE) text += node.textContent;
      }
      tryMatch(cleanText(text), 'greenhouse-wrapper', 1, 0.98);
    }
  }

  // 13. Lever wrapper
  const leverWrapper = field.closest('.application-question');
  if (leverWrapper) {
    const leverLabel = leverWrapper.querySelector('.application-label');
    if (leverLabel) {
      tryMatch(cleanText(leverLabel.textContent), 'lever-wrapper', 1, 0.98);
    }
  }

  // 14. Workday wrapper
  const wdWrapper = field.closest('[data-automation-id="formField"]');
  if (wdWrapper) {
    const wdLabel = wdWrapper.querySelector('[data-automation-id="formLabel"]');
    if (wdLabel) {
      tryMatch(cleanText(wdLabel.textContent), 'workday-wrapper', 1, 0.98);
    }
  }

  // 15. nearest visible text (fallback)
  if (!questionText && field.textContent) {
     tryMatch(cleanText(field.textContent), 'nearest-visible-text', 0, 0.20);
  }

  // Extract options if it's a select or radio group
  let options: string[] | undefined;
  if (field instanceof HTMLSelectElement) {
    options = Array.from(field.options).map(o => o.textContent?.trim() || '').filter(Boolean);
  } else if ((field as any).type === 'radio' || (field as any).type === 'checkbox' || field.classList.contains('chip') || field.getAttribute('role') === 'radio') {
    // Collect siblings
    const groupName = (field as any).name;
    const type = (field as any).type || field.getAttribute('role');
    const selector = groupName ? `input[name="${escapeAttributeValue(groupName)}"]` : (field.classList.contains('chip') ? '.chip' : `[role="${type}"], input[type="${type}"]`);
    let containerForOptions = field.closest('.b24-form-field, .form-group, .field-wrapper, [role="group"], [role="radiogroup"], fieldset, [role="listitem"]');
    if (!containerForOptions) containerForOptions = field.parentElement;
    if (containerForOptions) {
      const els = Array.from(containerForOptions.querySelectorAll(selector));
      options = els.map(e => e.textContent?.trim() || (e as any).value || '').filter(Boolean);
    }
  }

  if (fieldId) {
    PipelineObserver.recordExtraction(source || 'none', questionText || '', performance.now() - t0);
  }

  return {
    questionText: questionText || '',
    confidence,
    source,
    distance,
    nameAttr: (field as any).name || undefined,
    idAttr: field.id || undefined,
    fieldType: field.tagName.toLowerCase(),
    options
  };
}
