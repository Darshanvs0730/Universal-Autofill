import { predictField } from './src/engine/scoring';

const testContexts = [
  {
    label: 'Graduation Year *',
    fieldType: 'select',
    idAttr: '',
    nameAttr: ''
  },
  {
    label: 'Year of experience *',
    fieldType: 'select',
    idAttr: '',
    nameAttr: ''
  },
  {
    label: 'Resume Link *',
    fieldType: 'input',
    idAttr: '',
    nameAttr: ''
  }
];

testContexts.forEach(ctx => {
  const prediction = predictField(ctx, {});
  console.log(`Label: ${ctx.label} | Canonical: ${prediction?.canonicalField} | Confidence: ${prediction?.confidence} | Band: ${prediction?.band}`);
});
