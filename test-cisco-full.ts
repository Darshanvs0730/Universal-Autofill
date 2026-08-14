import { predictField } from './src/engine/scoring';

const context = {
  label: undefined,
  nearbyText: 'Have you ever been issued a Cisco Employee ID or Cisco Email Address? * Yes No This includes individuals who were Interns, Co-Ops, Temporary, and Contractors at Cisco',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
console.log(predictField(context, {}));
