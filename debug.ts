import { normalizeSemantic, getSemanticAliases } from './src/engine/semanticGraph.js';
import { classifyIntent, intentToCanonical } from './src/engine/intent.js';
import { inferCanonical } from './src/engine/scoring.js';

const context = {
  fieldType: 'input',
  label: 'Spouse Phone Number',
  placeholder: 'Enter phone number',
};

const combined = normalizeSemantic([context.label, context.placeholder, (context as any).ariaLabel, context.nearbyText, context.sectionHeading].filter(Boolean).join(' '));
console.log('combined:', combined);
if (!combined) console.log('null at 1');

const intent = classifyIntent(context);
console.log('intent:', intent);
const inferred = inferCanonical(context);
console.log('inferred:', inferred);

const canonicalField = inferred ?? intentToCanonical(intent) ?? null;
console.log('canonicalField:', canonicalField);
if (!canonicalField) console.log('null at 2');
