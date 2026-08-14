import { predictControls } from './src/engine/fill.ts';

const context = {
  label: 'Have you ever been issued a Cisco Employee ID or Cisco Email Address?*',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
const profile = {
  experienceLevel: 'Fresher',
  yearsOfExperience: '0'
};

const fields = [{
  fieldId: 'f1',
  context,
  control: { kind: 'radio', element: {} } // Mock element
}];

console.log(predictControls(fields, profile));
