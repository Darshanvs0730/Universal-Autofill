import { describe, expect, it } from 'vitest';
import { validateResults, hasNoHallucination, isSafeToApply } from './validation';
import type { AutofillFieldResult } from '../shared/types';

describe('validation', () => {
  it('accepts safe auto-applied results', () => {
    const result: AutofillFieldResult = {
      fieldId: 'f1',
      prediction: { canonicalField: 'personal.firstName', recommendedAnswer: 'John', confidence: 0.9, reasoning: '', source: 'rules' },
      band: 'auto',
      outcome: 'VERIFIED_SUCCESS',
    };
    expect(isSafeToApply(result)).toBe(true);
  });

  it('rejects unapplied fields', () => {
    const result: AutofillFieldResult = {
      fieldId: 'f2',
      prediction: { canonicalField: 'personal.firstName', recommendedAnswer: 'John', confidence: 0.9, reasoning: '', source: 'rules' },
      band: 'auto',
      outcome: 'FAILED',
    };
    expect(isSafeToApply(result)).toBe(false);
  });
});
