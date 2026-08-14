import { predictField } from './src/engine/scoring';

const context = {
  label: undefined,
  nearbyText: 'Yes No',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
console.log(predictField(context));
