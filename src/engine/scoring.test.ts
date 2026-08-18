import { describe, expect, it } from 'vitest';
import type { ExtractedQuestion, ProfileRecord } from '../shared/types';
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
    const prediction = predictField({ questionText: 'Email Address', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction?.canonicalField).toBe('contact.email');
    expect(prediction?.confidence).toBeGreaterThan(0.75);
  });

  it('predicts phone field', () => {
    const prediction = predictField({ questionText: 'Mobile Number', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction?.canonicalField).toBe('contact.phone');
  });

  it('predicts custom answer field', () => {
    const prediction = predictField({ questionText: 'Why do you want to work here?', fieldType: 'textarea' , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction?.canonicalField).toBe('custom.freeText');
  });

  describe('Bitrix24 fields debug', () => {
    it('should correctly score Name, College, and Branch', () => {
      const mockProfile = { fullName: 'John Doe', college: 'MIT', degree: 'B.Sc' } as ProfileRecord;
      const fields = [
        { questionText: 'Name', idAttr: 'name', nameAttr: 'name', fieldType: 'text', confidence: 1, source: 'test', distance: 0 },
        { questionText: 'College', idAttr: 'college', nameAttr: 'college', fieldType: 'text', confidence: 1, source: 'test', distance: 0 },
        { questionText: 'Branch', idAttr: 'branch', nameAttr: 'branch', fieldType: 'text', confidence: 1, source: 'test', distance: 0 },
      ];
      for (const f of fields) {
        const p = predictField(f, profile);

      }
    });
  });
});
