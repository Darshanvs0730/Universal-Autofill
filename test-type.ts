import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<input type="Radio">`);
const input = dom.window.document.querySelector('input');
console.log(input?.type);
