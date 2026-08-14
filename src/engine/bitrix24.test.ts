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
      { label: 'Graduation Year *', fieldType: 'select' },
      { label: 'Year of experience *', fieldType: 'select' },
      { label: 'Resume Link *', fieldType: 'input' }
    ];

    for (const t of tests) {
      const pred = predictField({
        label: t.label,
        fieldType: t.fieldType,
      } as any, mockProfile);
      
      console.log(`${t.label} -> ${pred?.canonicalField} | Confidence: ${pred?.confidence}`);
      if (!pred) {
        // Test why it failed
        const testContext = { label: t.label, fieldType: t.fieldType };
        const text = [testContext.label].join(' ');
        const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const normalized = normalize(text);
        console.log(`  Failed. normalized label: "${normalized}"`);
      }
    }
  });
});
