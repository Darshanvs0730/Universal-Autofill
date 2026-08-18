import { describe, it } from 'vitest';
import { predictField } from './scoring';

describe('Bitrix24 fields debug 2', () => {
  it('should correctly score Graduation Year, Year of Experience, and Resume Link', () => {
    const mockProfile = {
      graduationYear: '2026',
      yearsOfExperience: '0',
      resumeUrl: 'https://docs.google.com/document/d/1resume'
    } as any;
    
    const tests = [
      { questionText: 'Graduation Year *', fieldType: 'select' , confidence: 1, source: 'test', distance: 0 },
      { questionText: 'Year of experience *', fieldType: 'select' , confidence: 1, source: 'test', distance: 0 },
      { questionText: 'Resume Link *', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }
    ];

    for (const t of tests) {
      const pred = predictField({
        questionText: t.questionText,
        fieldType: t.fieldType, confidence: 1, source: 'test', distance: 0 } as any, mockProfile);
      

      if (!pred) {
        // Test why it failed
        const testContext = { questionText: t.questionText, fieldType: t.fieldType , confidence: 1, source: 'test', distance: 0 };
        const text = [testContext.questionText].join(' ');
        const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const normalized = normalize(text);

      }
    }
  });
});
