import { JSDOM } from 'jsdom';

const html = `
<!DOCTYPE html>
<html>
<body>
<div class="auth-card col-10">
  <form class="auth-form-container">
      <div class="d-flex flex-column flex-sm-row h-gap-2-5">
        <span class="input-wrapper">
           <input type="text" id="sign_up_master_data_postal_code" name="sign_up_master_data[postal_code]">
           <label class="custom-input-label required" for="sign_up_master_data_postal_code">Postal code *</label>
        </span>
        <span class="input-wrapper">
           <input type="text" id="sign_up_master_data_city" name="sign_up_master_data[city]">
           <label class="custom-input-label required" for="sign_up_master_data_city">City *</label>
        </span>
      </div>
  </form>
</div>
</body>
</html>
`;

const dom = new JSDOM(html);
(global as any).window = dom.window;
(global as any).document = dom.window.document;
(global as any).HTMLElement = dom.window.HTMLElement;
(global as any).HTMLInputElement = dom.window.HTMLInputElement;
(global as any).HTMLSelectElement = dom.window.HTMLSelectElement;
(global as any).HTMLTextAreaElement = dom.window.HTMLTextAreaElement;

import { collectTargets } from '../src/engine/collector';
import { predictControls } from '../src/engine/fill';

const context = {
  label: 'City *',
  placeholder: undefined,
  ariaLabel: undefined,
  nearbyText: 'Postal code *\n        \n        \n           \n           City *',
  sectionHeading: undefined,
  nameAttr: 'sign_up_master_data[city]',
  idAttr: 'sign_up_master_data_city',
  fieldType: 'input',
  options: undefined,
  hasAutocomplete: false
};

const profile = {
  title: 'Mr.',
  firstName: 'Darshan',
  lastName: 'V Sunkanur',
  pinCode: '560078',
  phone: '+919741232661',
  currentLocation: 'Bangalore'
};



const fields = collectTargets(document);
const fills = predictControls(fields, profile as any);
fills.forEach(f => {
  console.log(`${f.label}: prediction=${f.prediction?.canonicalField}, conf=${f.prediction?.confidence}, band=${f.band}, val=${f.value}`);
});
