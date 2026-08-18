import { lookupSemanticNode, semanticGraph } from '../src/engine/semanticGraph';
import { predictField } from '../src/engine/scoring';

const context = {
  questionText: "Street / House number *",
  placeholder: undefined,
  nearbyText: "Please enter information below about yourself and/or your organisation.",
  sectionHeading: "Contact information",
  nameAttr: "sign_up_master_data[street]",
  idAttr: "sign_up_master_data_street",
  fieldType: "input",
  options: undefined,
  confidence: 1, source: 'test', distance: 0
};

const profile = {
  title: "Mr.",
  firstName: "Darshan",
  lastName: "V Sunkanur",
  currentLocation: "Bangalore",
  phone: "+919741232661"
} as any;

console.log("Prediction for Street:", predictField(context, profile));

const vatContext = {
  questionText: "VAT ID",
  placeholder: undefined,
  nearbyText: "Please enter information below about yourself and/or your organisation.",
  sectionHeading: "Contact information",
  nameAttr: "sign_up_master_data[vat_id]",
  idAttr: "sign_up_master_data_vat_id",
  fieldType: "input",
  options: undefined,
  confidence: 1, source: 'test', distance: 0
};
console.log("Prediction for VAT ID:", predictField(vatContext, profile));

const titleContext = {
  questionText: "Title",
  placeholder: undefined,
  nearbyText: "Please enter information below about yourself and/or your organisation.",
  sectionHeading: "Contact information",
  nameAttr: "sign_up_master_data[title]",
  idAttr: "sign_up_master_data_title",
  fieldType: "select",
  options: ["Mr.", "Ms.", "Mx.", "Not specified"],
  confidence: 1, source: 'test', distance: 0
};
console.log("Prediction for Title:", predictField(titleContext, profile));
