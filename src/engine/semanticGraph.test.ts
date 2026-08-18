import { describe, expect, it } from 'vitest';
import { lookupSemanticNode, normalizeSemantic } from './semanticGraph';

describe('semanticGraph', () => {
  it('detects phone aliases', () => {
    expect(lookupSemanticNode('Primary Contact Number')).toMatchObject({ canonicalField: 'contact.phone' });
  });

  it('detects github aliases', () => {
    expect(lookupSemanticNode('GitHub Profile')).toMatchObject({ canonicalField: 'contact.github' });
  });

  it('detects work authorization aliases', () => {
    expect(lookupSemanticNode('Are you authorized to work?')).toMatchObject({ canonicalField: 'workAuthorization.eligible' });
  });

  it('debug country code', () => {



  });
  
  describe('normalizeSemantic', () => {
    it('strips bare e.g. / ex. / i.e. fragments', () => {
      expect(normalizeSemantic('Address e.g. 123 Main St')).toBe('address');
      expect(normalizeSemantic('Salary ex. 50000')).toBe('salary');
      expect(normalizeSemantic('Degree i.e. Bachelors')).toBe('degree');
    });

    it('strips leading what is / what\'s your', () => {
      expect(normalizeSemantic('What is your name?')).toBe('name');
      expect(normalizeSemantic('What\'s your phone number')).toBe('phone number');
      expect(normalizeSemantic('What is salary')).toBe('salary');
    });

    it('strips trailing optional / below', () => {
      expect(normalizeSemantic('Resume optional')).toBe('resume');
      expect(normalizeSemantic('Cover letter (optional)')).toBe('cover letter');
      expect(normalizeSemantic('Upload resume below')).toBe('upload resume');
    });
  });
});
