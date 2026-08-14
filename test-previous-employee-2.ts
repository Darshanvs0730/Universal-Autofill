import { predictField } from './src/engine/scoring';

const context = {
  sectionHeading: 'Have you ever been issued a Cisco Employee ID or Cisco Email Address?*',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
const profile = {
  experienceLevel: 'Fresher',
  yearsOfExperience: '0'
};

console.log(predictField(context, profile));
