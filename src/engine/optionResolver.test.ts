import { describe, expect, it } from 'vitest';
import { resolveChoice } from './optionResolver';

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

describe('optionResolver', () => {
  it('selects exact yes/no choices', () => {
    const match = resolveChoice(['Yes', 'No'], profile, ['No']);
    expect(match?.value).toBe('No');
  });

  it('selects partial matching choice', () => {
    const match = resolveChoice(['Remote', 'Hybrid', 'Onsite'], profile, ['Hybrid']);
    expect(match?.value).toBe('Hybrid');
  });

  it('returns null when no match exists', () => {
    const match = resolveChoice(['Option A', 'Option B'], profile, ['No']);
    expect(match).toBeNull();
  });

  it('infers boolean choice from profile answers', () => {
    const match = resolveChoice(['Yes', 'No'], profile, [], 'workAuthorization.eligible');
    expect(match?.value).toBe('No');
  });
});
