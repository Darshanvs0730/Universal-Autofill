import { describe, expect, it } from 'vitest';
import type { FieldContext, ProfileRecord } from '../shared/types';
import { predictField, getConfidenceBand } from './scoring';

const profile = {
  id: '1',
  fullName: 'Darshan V Sunkanur',
  email: 'darshan@example.com',
  phone: '1234567890',
  linkedin: 'linkedin.com/in/darshan',
  github: 'github.com/darshan',
  portfolio: 'portfolio.dev',
  currentLocation: 'Bangalore',
  country: 'India',
  salaryExpectation: '100000',
  noticePeriod: '2 weeks',
  workMode: 'Remote',
  workAuthorization: 'No',
  visaStatus: 'No',
  customAnswers: { default: 'I love building products.' },
} as const;

describe('scoring', () => {
  it('predicts email field', () => {
    const prediction = predictField({ label: 'Email Address', fieldType: 'input' }, profile as never);
    expect(prediction?.canonicalField).toBe('contact.email');
    expect(prediction?.confidence).toBeGreaterThan(0.75);
  });

  it('predicts phone field', () => {
    const prediction = predictField({ label: 'Mobile Number', fieldType: 'input' }, profile as never);
    expect(prediction?.canonicalField).toBe('contact.phone');
  });

  it('predicts custom answer field', () => {
    const prediction = predictField({ label: 'Why do you want to work here?', fieldType: 'textarea' }, profile as never);
    expect(prediction?.canonicalField).toBe('custom.freeText');
  });

  describe('Bitrix24 fields debug', () => {
    it('should correctly score Name, College, and Branch', () => {
      const mockProfile = { fullName: 'John Doe', college: 'MIT', degree: 'B.Sc' } as ProfileRecord;
      const fields = [
        { label: undefined, nearbyText: 'Name *', idAttr: 'name', nameAttr: 'name', fieldType: 'text' },
        { label: undefined, nearbyText: 'College *', idAttr: 'college', nameAttr: 'college', fieldType: 'text' },
        { label: undefined, nearbyText: 'Branch *', idAttr: 'branch', nameAttr: 'branch', fieldType: 'text' },
      ];
      for (const f of fields) {
        const p = predictField(f, profile);
        console.log(f.nearbyText, p?.canonicalField, p?.confidence, p ? getConfidenceBand(p.confidence, p.canonicalField) : 'null');
      }
    });
  });
});
