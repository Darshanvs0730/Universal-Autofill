import { predictField } from './src/engine/scoring';

const context = {
  label: 'Yes',
  nearbyText: 'Yes',
  fieldType: 'radio',
  options: ['Yes', 'No']
};
console.log(predictField(context, {}));
