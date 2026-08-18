import { describe, expect, it } from 'vitest';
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

describe('prediction', () => {
  it('classifies email confidently', () => {
    const prediction = predictField({ questionText: 'Email Address', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction?.canonicalField).toBe('contact.email');
    expect(prediction?.confidence).toBeGreaterThan(0.8);
    expect(['auto', 'review']).toContain(getConfidenceBand(prediction!.confidence));
  });

  it('predicts custom answer for open-ended prompts', () => {
    const prediction = predictField({ questionText: 'Why do you want to work here?', fieldType: 'textarea' , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction?.canonicalField).toBe('custom.freeText');
  });

  it('skips low-signal fields', () => {
    const prediction = predictField({ questionText: 'Something random', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction).toBeNull();
  });

  it('classifies work authorization as choice-based intent', () => {
    const prediction = predictField({ questionText: 'Are you authorized to work in the US?', fieldType: 'select', options: ['Yes', 'No'] , confidence: 1, source: 'test', distance: 0 }, profile as never);
    expect(prediction?.canonicalField).toBe('workAuthorization.eligible');
  });
});
