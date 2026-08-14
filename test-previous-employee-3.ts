import { lookupSemanticNode } from './src/engine/semanticGraph';

const text = 'Have you ever been issued a Cisco Employee ID or Cisco Email Address?*';
console.log(lookupSemanticNode(text, undefined, text));
