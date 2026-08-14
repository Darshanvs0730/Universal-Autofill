const normalize = (value) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');

const semanticGraph = [
  {
    canonicalField: 'contact.phone',
    label: 'Phone',
    aliases: [
      'phone',
      'mobile',
      'cell',
      'phone number',
      'contact number',
      'telephone',
      'best number',
      'mobile number',
    ],
  },
  {
    canonicalField: 'contact.phoneCountryCode',
    label: 'Phone Country Code',
    aliases: [
      'country code',
      'region code',
      'country region code',
      'dialing code',
      'phone code',
    ],
  }
];

function lookupSemanticNode(text) {
  const normalized = normalize(text);
  if (!normalized) return null;

  let best = null;
  let bestScore = 0;

  for (const node of semanticGraph) {
    const nodeText = [node.label, ...node.aliases].map(normalize);
    let score = 0;

    for (const candidate of nodeText) {
      if (normalized === candidate) { score += 1.2; console.log(node.canonicalField, "matched exact", candidate); }
      else if (normalized.includes(candidate) && candidate.length > 3) { score += 0.6; console.log(node.canonicalField, "matched includes", candidate); }
      else if (candidate.includes(normalized) && normalized.length > 3) { score += 0.35; console.log(node.canonicalField, "matched reverse includes", candidate); }
    }

    console.log(`Node ${node.canonicalField} score:`, score);

    if (score > bestScore) {
      best = node;
      bestScore = score;
    }
  }

  return bestScore > 0 ? best : null;
}

console.log('Result for "Phone Number Country/Region code":');
console.log(lookupSemanticNode('Phone Number Country/Region code'));
