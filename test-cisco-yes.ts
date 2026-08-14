import { predictField } from './src/engine/scoring';

const context = {
  label: 'Yes',
  nearbyText: undefined,
  fieldType: 'radio',
  options: ['Yes', 'No']
};
console.log(predictField(context, {}));
