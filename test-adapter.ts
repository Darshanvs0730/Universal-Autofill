import { JSDOM } from 'jsdom';
import fs from 'fs';

const dom = new JSDOM(`
  <form>
    <div>
      <label>Yes <input type="radio" name="cisco" value="Y"></label>
    </div>
    <div>
      <label>No <input type="radio" name="cisco" value="N"></label>
    </div>
  </form>
`);
const document = dom.window.document;
const yesRadio = document.querySelector('input[value="Y"]') as HTMLInputElement;
const noRadio = document.querySelector('input[value="N"]') as HTMLInputElement;

// Mock control
const control = {
  element: yesRadio,
  kind: 'radio' as any,
  label: 'Yes',
};

// Extracted from nativeCheckable
const value = 'No';
const el = control.element as HTMLInputElement;
const root = el.ownerDocument;
let candidates: Element[] = [];
const groupName = el.getAttribute('name');

if (groupName) {
  candidates = Array.from(root.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${groupName}"]`));
}

const normalizeText = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
const normVal = normalizeText(value);

let clickTarget: HTMLElement | null = null;
for (const candidate of candidates) {
  let text = candidate.getAttribute('value');
  if (!text && candidate.id) {
    const labelFor = root.querySelector(`label[for="${candidate.id}"]`);
    if (labelFor?.textContent) text = labelFor.textContent;
  }
  if (!text) text = candidate.parentElement?.textContent;
  if (!text) text = candidate.nextElementSibling?.textContent;
  if (!text && candidate instanceof HTMLInputElement) text = candidate.value;
  
  const normText = normalizeText(text || '');
  if (normText === normVal) {
    clickTarget = candidate as HTMLElement;
    break;
  }
}

console.log('Value to fill:', value);
console.log('NormVal:', normVal);
console.log('Candidates length:', candidates.length);
console.log('Found target:', clickTarget ? clickTarget.parentElement?.outerHTML : 'none');
