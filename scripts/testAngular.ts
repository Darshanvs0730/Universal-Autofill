import { JSDOM } from 'jsdom';

const html = `
<!DOCTYPE html>
<html>
<body>
  <form>
    <div>
      <label>user name</label>
      <input type="text" placeholder="Enter your email id" name="email">
    </div>
  </form>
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

const profile = {
  email: 'darshansunkanur999@gmail.com'
};

const fields = collectTargets(document);
const fills = predictControls(fields, profile as any);

fills.forEach(f => {
  console.log(`${f.label}: prediction=${f.prediction?.canonicalField}, conf=${f.prediction?.confidence}, band=${f.band}, val=${f.value}`);
});
