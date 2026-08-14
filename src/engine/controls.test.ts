import { describe, expect, it } from 'vitest';
import { resolveControlValue } from './controls';

const profile = {
  id: '1',
  fullName: 'Darshan V Sunkanur',
  email: 'darshan@example.com',
  phone: '1234567890',
  workAuthorization: 'No',
  visaStatus: 'No',
  workMode: 'Remote',
  customAnswers: {},
} as const;

describe('controls', () => {
  it('returns text value for text controls', () => {
    const result = resolveControlValue({ canonicalField: 'contact.email', confidence: 0.99, recommendedAnswer: 'darshan@example.com', reasoning: '', source: 'semantic' }, { element: document.createElement('input'), kind: 'text' });
    expect(result).toBe('darshan@example.com');
  });

  it('chooses matching select option', () => {
    const select = document.createElement('select');
    const opt = document.createElement('option');
    opt.textContent = 'No';
    select.appendChild(opt);
    const result = resolveControlValue({ canonicalField: 'workAuthorization.eligible', confidence: 0.99, recommendedAnswer: 'No', reasoning: '', source: 'semantic' }, { element: select, kind: 'select', options: ['Yes', 'No'] });
    expect(result).toBe('No');
  });

  it('selects radio option by semantic match', () => {
    const input = document.createElement('input');
    const result = resolveControlValue({ canonicalField: 'preferences.workMode', confidence: 0.99, recommendedAnswer: 'Remote', reasoning: '', source: 'semantic' }, { element: input, kind: 'radio', options: ['Onsite', 'Remote', 'Hybrid'] });
    expect(result).toBe('Remote');
  });

  it('handles checkbox boolean mapping', () => {
    const input = document.createElement('input');
    const result = resolveControlValue({ canonicalField: 'workAuthorization.eligible', confidence: 0.99, recommendedAnswer: 'Yes', reasoning: '', source: 'semantic' }, { element: input, kind: 'checkbox', options: ['Yes'] });
    expect(result).toBe(true);
  });
});
