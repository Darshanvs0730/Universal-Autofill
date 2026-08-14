import { lookupSemanticNode, semanticGraph } from '../src/engine/semanticGraph';
import { predictField } from '../src/engine/scoring';

const context = {
  label: "Street / House number *",
  placeholder: undefined,
  nearbyText: "Please enter information below about yourself and/or your organisation.",
  sectionHeading: "Contact information",
  nameAttr: "sign_up_master_data[street]",
  idAttr: "sign_up_master_data_street",
  fieldType: "input",
  options: undefined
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
  label: "VAT ID",
  placeholder: undefined,
  nearbyText: "Please enter information below about yourself and/or your organisation.",
  sectionHeading: "Contact information",
  nameAttr: "sign_up_master_data[vat_id]",
  idAttr: "sign_up_master_data_vat_id",
  fieldType: "input",
  options: undefined
};
console.log("Prediction for VAT ID:", predictField(vatContext, profile));

const titleContext = {
  label: "Title",
  placeholder: undefined,
  nearbyText: "Please enter information below about yourself and/or your organisation.",
  sectionHeading: "Contact information",
  nameAttr: "sign_up_master_data[title]",
  idAttr: "sign_up_master_data_title",
  fieldType: "select",
  options: ["Mr.", "Ms.", "Mx.", "Not specified"]
};
console.log("Prediction for Title:", predictField(titleContext, profile));
