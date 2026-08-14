import { predictField } from './src/engine/scoring';
import { getChoiceAnswer } from './src/engine/controls';
import { semanticGraph } from './src/engine/semanticGraph';

const context = {
  label: 'Yes',
  nearbyText: 'Have you ever been issued a Cisco Employee ID or Cisco Email Address? * Yes No This includes individuals who were Interns, Co-Ops, Temporary, and Contractors at Cisco',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
const profile = {
  experienceLevel: 'Fresher'
};

const pred = predictField(context, profile);
console.log("Predicted:", pred?.canonicalField);
