import { predictField } from './src/engine/scoring';

const context = {
  label: 'Have you ever been issued a Cisco Employee ID or Cisco Email Address?',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
console.log(predictField(context, {}));
