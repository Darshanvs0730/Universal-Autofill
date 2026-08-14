import { predictField } from './src/engine/scoring.js';
import { getConfidenceBand } from './src/engine/scoring.js';

const profile = {
  fullName: 'Darshan V Sunkanur',
  college: 'AlgoUniversity',
  degree: 'Computer Science',
};

const fields = [
  { label: 'Name *', fieldType: 'text', nearbyText: 'Name *', idAttr: 'name', nameAttr: 'name' },
  { label: 'College *', fieldType: 'text', nearbyText: 'College *', idAttr: 'college', nameAttr: 'college' },
  { label: 'Branch *', fieldType: 'text', nearbyText: 'Branch *', idAttr: 'branch', nameAttr: 'branch' },
];

for (const f of fields) {
  const p = predictField(f, profile);
  if (p) {
    console.log(f.label, '=>', p.canonicalField, 'confidence:', p.confidence, 'band:', getConfidenceBand(p.confidence, p.canonicalField));
  } else {
    console.log(f.label, '=> no prediction');
  }
}
