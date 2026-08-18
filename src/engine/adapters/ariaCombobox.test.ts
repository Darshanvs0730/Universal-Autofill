import { describe, expect, it } from 'vitest';
import { selectMatchingOption } from './ariaCombobox';

describe('AriaCombobox selectMatchingOption', () => {
  it('supports exact matching', () => {
    expect(selectMatchingOption(['United States', 'India', 'Canada'], 'India')).toBe('India');
  });

  it('supports metadata stripped matching (strips emojis and + dial codes)', () => {
    // Tests India 🇮🇳
    expect(selectMatchingOption(['India 🇮🇳', 'United States 🇺🇸'], 'India')).toBe('India 🇮🇳');
    
    // Tests India +91
    expect(selectMatchingOption(['India +91', 'Canada +1'], 'India')).toBe('India +91');
    
    // Tests India (+91)
    expect(selectMatchingOption(['India (+91)', 'Canada (+1)'], 'India')).toBe('India (+91)');

    // Tests India - +91
    expect(selectMatchingOption(['India - +91'], 'India')).toBe('India - +91');
  });

  it('supports startsWith matching', () => {
    expect(selectMatchingOption(['United States of America', 'United Kingdom'], 'United States')).toBe('United States of America');
  });

  it('supports fuzzy matching for typos', () => {
    expect(selectMatchingOption(['Software Engineer', 'Product Manager'], 'Software Enginer')).toBe('Software Engineer');
  });
});
