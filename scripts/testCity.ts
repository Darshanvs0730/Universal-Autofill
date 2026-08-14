import { predictField } from './src/engine/scoring';
import { extractContext } from './src/engine/collector';

const cityContext = {
  label: "City *",
  placeholder: undefined,
  nearbyText: undefined,
  sectionHeading: undefined,
  nameAttr: "sign_up_master_data[city]",
  idAttr: "sign_up_master_data_city",
  fieldType: "input",
  options: undefined
};

const profile = {
  currentLocation: 'Bangalore',
  country: 'India',
};

const pred = predictField(cityContext as any, profile as any);
console.log('City Prediction:', pred);
