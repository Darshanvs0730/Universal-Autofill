import { getChoiceAnswer } from './src/engine/controls';

const profile = {
  experienceLevel: 'Fresher'
};
console.log(getChoiceAnswer('employment.previousEmployer' as any, profile as any));
