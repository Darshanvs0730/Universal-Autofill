import { JSDOM } from 'jsdom';

const dom = new JSDOM(`
  <div class="question">
    <label>Have you ever been issued a Cisco Employee ID or Cisco Email Address?*</label>
    <div class="options">
      <div class="radio-wrapper">
        <input type="radio" value="Yes" />
        <label>Yes</label>
      </div>
      <div class="radio-wrapper">
        <input type="radio" value="No" />
        <label>No</label>
      </div>
    </div>
  </div>
`);
const document = dom.window.document;

function escapeAttributeValue(value: string) {
  return value.replace(/"/g, '\\"');
}
function normalize(text?: string | null): string {
  if (!text) return '';
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

const value = "No";
const controlElement = document.querySelectorAll('input')[0]; // The "Yes" radio
const root = document;

const container = controlElement.closest('fieldset') || controlElement.closest('.radio-group') || controlElement.parentElement?.parentElement || controlElement.parentElement;
let candidates: Element[] = [];
if (container) {
  candidates = Array.from(container.querySelectorAll('input[type="radio"], [role="radio"]'));
}

const target = candidates.find((candidate) => {
  let text = candidate.closest('label')?.textContent;
  if (!text && candidate.id) text = candidate.ownerDocument.querySelector(`label[for="${escapeAttributeValue(candidate.id)}"]`)?.textContent;
  if (!text) text = candidate.nextElementSibling?.textContent;
  
  if (!text && candidate.parentElement && candidate.parentElement.querySelectorAll('input[type="radio"], [role="radio"]').length === 1) {
    text = candidate.parentElement.textContent;
  }
  
  if (!text && candidate instanceof dom.window.HTMLInputElement) text = candidate.value;
  if (!text) text = candidate.getAttribute('aria-label') || candidate.textContent;
  
  const normText = normalize(text || '');
  const normVal = normalize(value);
  console.log("Candidate text:", text, "normText:", normText, "normVal:", normVal);
  return normText === normVal || normText.split(/\s+/).includes(normVal);
});

console.log("Found target:", target?.outerHTML);
