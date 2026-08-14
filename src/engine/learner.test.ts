import { describe, expect, it } from 'vitest';
import { fieldSignatureFromResult, recordCorrection } from './learner';

describe('learner', () => {
  it('builds a deterministic field signature', () => {
    const signature = fieldSignatureFromResult({
      fieldId: 'email',
      band: 'auto',
      outcome: 'verified',
      prediction: {
        canonicalField: 'contact.email',
        confidence: 0.99,
        recommendedAnswer: 'darshan@example.com',
        reasoning: '',
        source: 'semantic',
      },
    });

    expect(signature).toBe('email:contact.email');
  });

  it('creates correction records', () => {
    const correction = recordCorrection('example.com', {
      fieldId: 'email',
      band: 'auto',
      outcome: 'verified',
      prediction: null,
    }, 'darshan@example.com');

    expect(correction.site).toBe('example.com');
    expect(correction.correctedValue).toBe('darshan@example.com');
  });
});
