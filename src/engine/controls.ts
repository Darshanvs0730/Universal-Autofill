import type { CanonicalField, FieldPrediction, ProfileRecord } from '../shared/types';

export type ControlKind = 'text' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'combobox' | 'iframe' | 'file';

export interface ControlTarget {
  /** The element discovered by the collector. This may be an ARIA widget rather
   * than a native form element. */
  element: HTMLElement;
  kind: ControlKind;
  label?: string;
  options?: string[];
  hasAutocomplete?: boolean;
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

function hasOptionMatch(options: string[], answer: string): boolean {
  const target = normalize(answer);
  return options.some((option) => {
    const o = normalize(option);
    return o === target || o.includes(target) || target.includes(o);
  });
}

function chooseOption(options: string[], answer: string): string | null {
  const target = normalize(answer);
  const exact = options.find((option) => normalize(option) === target);
  if (exact) return exact;
  const contains = options.find((option) => normalize(option).includes(target) || target.includes(normalize(option)));
  return contains ?? null;
}

export function resolveControlValue(prediction: FieldPrediction, control: ControlTarget): string | boolean | null {
  const answer = prediction.recommendedAnswer;
  if (!answer) return null;

  if (control.kind === 'text' || control.kind === 'textarea' || control.kind === 'combobox' || control.kind === 'file') {
    return answer;
  }

  if (control.kind === 'select') {
    if (!control.options?.length) return null;
    return chooseOption(control.options, answer);
  }

  if (control.kind === 'radio') {
    if (!control.options?.length) return null;
    return chooseOption(control.options, answer);
  }

  if (control.kind === 'checkbox') {
    // Consent checkboxes: always true
    if (prediction.canonicalField === 'consent.generic') return true;
    if (prediction.canonicalField === 'consent.communications') return answer === 'true';
    if (!control.options?.length) {
      // Single standalone checkbox — treat 'true'/'yes' as checked
      return answer.toLowerCase() === 'true' || answer.toLowerCase() === 'yes';
    }
    return hasOptionMatch(control.options, answer);
  }

  return null;
}

export function getChoiceAnswer(field: CanonicalField, profile: ProfileRecord): string {
  switch (field) {
    case 'personal.preferredName':
      if (profile.preferredName && profile.firstName && profile.preferredName.toLowerCase() !== profile.firstName.toLowerCase()) {
        return 'Yes';
      }
      return 'No';
    case 'workAuthorization.eligible':
      return profile.workAuthorization ?? 'Yes';
    case 'visaStatus.required':
      return profile.visaStatus ?? 'No';
    case 'employment.previousEmployer':
      return 'No';
    case 'consent.generic':
      return 'true';
    case 'preferences.workMode':
      return profile.workMode ?? '';
    case 'preferences.noticePeriod':
      return profile.noticePeriod ?? '';
    default:
      return '';
  }
}
