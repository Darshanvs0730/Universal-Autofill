const fs = require('fs');
const jsdom = require("jsdom");
const { JSDOM } = jsdom;

const html = `
<!DOCTYPE html>
<html>
<body>
<div class="auth-card col-10">
  <h2 class="auth-heading">Contact information</h2>
  <form class="auth-form-container">
    <div class="auth-input-group d-flex flex-column">
      <div class="d-flex type-selector">
         <input type="radio" id="type_0" name="sign_up_master_data[type]"><label for="type_0">Individual</label>
         <input type="radio" id="type_1" name="sign_up_master_data[type]"><label for="type_1">Organisation</label>
      </div>
      <div class="d-flex flex-column flex-sm-row h-gap-2-5">
        <span class="input-wrapper">
           <select id="sign_up_master_data_title" name="sign_up_master_data[title]">
             <option value="mr">Mr.</option>
             <option value="ms">Ms.</option>
           </select>
        </span>
        <span class="input-wrapper">
           <input type="text" id="sign_up_master_data_first_name" name="sign_up_master_data[first_name]">
        </span>
      </div>
      <span class="input-wrapper">
         <input type="text" id="sign_up_master_data_last_name" name="sign_up_master_data[last_name]">
      </span>
      <span class="input-wrapper">
         <input type="text" id="sign_up_master_data_street" name="sign_up_master_data[street]" required>
         <label class="custom-input-label required" for="sign_up_master_data_street">Street / House number *</label>
      </span>
      <span class="input-wrapper">
         <input type="text" id="sign_up_master_data_city" name="sign_up_master_data[city]" required>
         <label class="custom-input-label required" for="sign_up_master_data_city">City *</label>
      </span>
      <span class="input-wrapper">
         <select id="sign_up_master_data_country" name="sign_up_master_data[country]"><option>India</option></select>
         <label class="custom-input-label required" for="sign_up_master_data_country">Country *</label>
      </span>
      <span class="input-wrapper">
         <input type="text" id="sign_up_master_data_vat_id" name="sign_up_master_data[vat_id]">
         <label class="custom-input-label" for="sign_up_master_data_vat_id">VAT ID</label>
      </span>
      <span class="input-wrapper">
         <input type="text" id="sign_up_master_data_phone" name="sign_up_master_data[phone]">
         <label class="custom-input-label required" for="sign_up_master_data_phone">Phone *</label>
      </span>
    </div>
  </form>
</div>
</body>
</html>
`;

const dom = new JSDOM(html);
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.HTMLInputElement = dom.window.HTMLInputElement;
global.HTMLSelectElement = dom.window.HTMLSelectElement;
global.HTMLTextAreaElement = dom.window.HTMLTextAreaElement;

require('ts-node/register');
const { collectTargets } = require('./src/engine/collector.ts');
const { predictControls } = require('./src/engine/fill.ts');

const profile = {
  title: 'Mr.',
  firstName: 'Darshan',
  lastName: 'V Sunkanur',
  pinCode: '560078',
  phone: '+919741232661',
  // Simulate missing address fields
};

const fields = collectTargets();
const fills = predictControls(fields, profile);

fills.forEach(f => {
  console.log(`${f.label}: prediction=${f.prediction?.canonicalField}, conf=${f.prediction?.confidence}, band=${f.band}, val=${f.value}`);
});
