import { predictField } from './src/engine/scoring.ts';
import { resolveControlValue } from './src/engine/controls.ts';

const context = {
  label: 'Have you ever been issued a Cisco Employee ID or Cisco Email Address?*',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
const profile = {
  experienceLevel: 'Fresher',
  yearsOfExperience: '0'
};
const profile2 = {
  experienceLevel: undefined,
  yearsOfExperience: undefined
};

console.log("Fresher:", predictField(context, profile));
console.log("Non-Fresher:", predictField(context, profile2));
