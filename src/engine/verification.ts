import type { ControlTarget } from './controls';
import type { VerificationResult } from './adapters';
import { stripPhoneFormatting } from './phone';

export function normalizeVerificationValue(value: string | boolean): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  let str = String(value).trim().toLowerCase();
  
  // Date standardization (e.g. 05/2023 -> 052023, 2023-05 -> 052023)
  // Simplified for verification: strip all non-alphanumeric except for common currency/date separators before processing further
  
  // Currency stripping: remove $, €, £, and commas
  str = str.replace(/[$€£,]/g, '');

  // Strip hyphens and spaces for general text
  str = str.replace(/[-\s]+/g, ' ');

  // Phone normalization: strip all non-digits if it looks like a phone number
  // If the string contains predominantly numbers (like +1 (555) 123-4567)
  if (/^\+?[\d\s\-()]+$/.test(str) && str.replace(/\D/g, '').length >= 7) {
    return str.replace(/\D/g, '');
  }

  // Basic synonyms
  const synonyms: Record<string, string> = {
    'fluent': 'yes',
    'native': 'yes',
    'expert': 'yes',
    'united states': 'usa',
    'united states of america': 'usa',
    'us': 'usa',
    'united kingdom': 'uk'
  };
  if (synonyms[str]) return synonyms[str];
  
  // Aggressive alphanumeric trim for robust matching
  return str.replace(/[^a-z0-9]/g, '');
}

export function extractRawDOMValue(element: Element): string {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    if (element.type === 'checkbox' || element.type === 'radio') {
      return (element as HTMLInputElement).checked ? 'true' : 'false';
    }
    return element.value;
  }
  if (element instanceof HTMLSelectElement) {
    const selected = element.options[element.selectedIndex];
    if (selected) {
      return selected.text || selected.value;
    }
    return element.value;
  }
  // For ARIA comboboxes/custom dropdowns, they often store the display text in innerText or a specific attribute
  return element.textContent?.trim() || (element as HTMLElement).innerText?.trim() || '';
}

export function verifyDOMState(control: ControlTarget, expectedValue: string | boolean): VerificationResult {
  const rawDOM = extractRawDOMValue(control.element);
  const actualDOM = rawDOM;
  
  if (!expectedValue && expectedValue !== false && expectedValue !== '') {
    return {
      outcome: 'FAILED',
      diagnosticReason: 'NO_PROFILE_VALUE',
      expectedValue: String(expectedValue),
      actualDOMValue: actualDOM,
      rawDOMValue: rawDOM,
      normalizedDOMValue: ''
    };
  }

  const expectedStr = String(expectedValue);
  const expectedNorm = normalizeVerificationValue(expectedValue);
  const actualNorm = normalizeVerificationValue(actualDOM);

  if (!expectedNorm) {
    return {
      outcome: 'FAILED',
      diagnosticReason: 'LOW_CONFIDENCE', // No valid expected value to compare against
      expectedValue: expectedStr,
      actualDOMValue: actualDOM,
      rawDOMValue: rawDOM,
      normalizedDOMValue: actualNorm
    };
  }

  // Exact match
  if (actualNorm === expectedNorm) {
    return {
      outcome: 'VERIFIED_SUCCESS',
      expectedValue: expectedStr,
      actualDOMValue: actualDOM,
      rawDOMValue: rawDOM,
      normalizedDOMValue: actualNorm
    };
  }

  // Substring match
  if (actualNorm.includes(expectedNorm) || expectedNorm.includes(actualNorm)) {
    return {
      outcome: 'VERIFIED_SUCCESS',
      expectedValue: expectedStr,
      actualDOMValue: actualDOM,
      rawDOMValue: rawDOM,
      normalizedDOMValue: actualNorm
    };
  }

  return {
    outcome: 'FAILED',
    diagnosticReason: 'value-mismatch',
    expectedValue: expectedStr,
    actualDOMValue: actualDOM,
    rawDOMValue: rawDOM,
    normalizedDOMValue: actualNorm
  };
}
