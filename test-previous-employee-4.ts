import { lookupSemanticNode, semanticGraph } from './src/engine/semanticGraph';

function tokenize(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

const text = 'Have you ever been issued a Cisco Employee ID or Cisco Email Address?*';
const normalized = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
console.log("Normalized:", normalized);

for (const node of semanticGraph) {
  if (node.canonicalField === 'employment.previousEmployer') {
    const candidates = Array.from(new Set([node.label, ...node.aliases].map(a => a.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())));
    let score = 0;
    for (const candidate of candidates) {
      const candidateTokens = tokenize(candidate);
      if (candidateTokens.length === 0) continue;
      
      const textTokens = tokenize(normalized);
      const isMatch = candidateTokens.every((token, index) => {
        const found = textTokens.indexOf(token);
        if (found === -1) return false;
        // This is a naive containsWholePhrase check, let's see if the real one matches
        return true; 
      });
      console.log("Candidate:", candidate, "Match?", isMatch);
    }
  }
}

