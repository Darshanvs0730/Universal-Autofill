import { describe, expect, it } from 'vitest';
import { lookupSemanticNode } from './semanticGraph';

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
    console.log('Test 1:', lookupSemanticNode('Phone Number Country/Region code'));
    console.log('Test 2:', lookupSemanticNode('Country/Region code'));
    console.log('Test 3:', lookupSemanticNode('Phone Number'));
  });
});
