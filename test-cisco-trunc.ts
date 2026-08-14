import { predictField } from './src/engine/scoring';

const context = {
  label: 'Yes',
  nearbyText: 'Yes No This includes individuals who were Interns, Co-Ops, Temporary, and Contractors at Cisco',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
console.log(predictField(context, {}));
