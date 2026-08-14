import type { CanonicalField } from '../shared/types';

export type SemanticNode = {
  canonicalField: CanonicalField;
  label: string;
  aliases: string[];
  expectedOptions?: string[];
  related?: CanonicalField[];
  negativeKeywords?: string[];
};

const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const semanticGraph: SemanticNode[] = [
  {
    canonicalField: 'personal.ssn',
    label: 'SSN / Government ID',
    aliases: ['ssn', 'social security number', 'national id', 'government id', 'id number'],
    negativeKeywords: [],
  },
  {
    canonicalField: 'personal.fullName',
    label: 'Full Name',
    aliases: ['full name', 'legal name', 'your name', 'candidate name', 'applicant name', 'what is your name'],
    negativeKeywords: ['company', 'employer', 'manager', 'supervisor', 'reference', 'emergency', 'spouse', 'next of kin', 'referred by', 'recruiter', 'hiring', 'contact name'],
  },
  {
    canonicalField: 'personal.firstName',
    label: 'First Name',
    aliases: ['first name', 'given name', 'forename', 'fname', 'legal given name', 'legal first name', 'legal given name s', 'legal local given name', 'legal local first name', 'legal local given name s'],
  },
  {
    canonicalField: 'diversity.ethnicity',
    label: 'Ethnicity',
    aliases: ['ethnicity', 'race', 'ethnic background'],
    expectedOptions: ['hispanic', 'latino', 'white', 'black', 'african american', 'native hawaiian', 'pacific islander', 'asian', 'american indian', 'alaska native', 'two or more races', 'decline', 'do not wish to answer'],
  },
  {
    canonicalField: 'personal.gender',
    label: 'Gender',
    aliases: ['gender', 'sex', 'gender identity'],
    expectedOptions: ['male', 'female', 'non-binary', 'other', 'decline', 'do not wish to answer'],
  },
  {
    canonicalField: 'diversity.veteran',
    label: 'Veteran Status',
    aliases: ['veteran status', 'protected veteran', 'veteran'],
    expectedOptions: ['i am a protected veteran', 'i am not a protected veteran', 'decline', 'do not wish to answer'],
  },
  {
    canonicalField: 'diversity.disability',
    label: 'Disability Status',
    aliases: ['disability', 'disability status', 'disabled'],
    expectedOptions: ['yes', 'no', 'decline', 'do not wish to answer'],
  },
  {
    canonicalField: 'personal.lastName',
    label: 'Last Name',
    aliases: ['last name', 'surname', 'family name', 'lname', 'legal family name', 'legal last name', 'legal local family name', 'legal local last name'],
  },
  {
    canonicalField: 'personal.middleName',
    label: 'Middle Name',
    aliases: ['middle name', 'middle initial', 'second name'],
  },
  {
    canonicalField: 'personal.preferredName',
    label: 'Preferred Name',
    aliases: ['preferred name', 'preferred first name', 'nickname', 'goes by'],
  },
  {
    canonicalField: 'personal.title',
    label: 'Title',
    aliases: ['title', 'salutation', 'prefix', 'honorific', 'mr ms dr'],
    negativeKeywords: ['job', 'position', 'role', 'designation', 'current title'],
  },

  {
    canonicalField: 'contact.email',
    label: 'Email',
    aliases: ['email', 'email address', 'primary email', 'contact email', 'work email', 'personal email', 'e mail', 'email id', 'e mail address'],
    negativeKeywords: ['manager', 'supervisor', 'reference', 'recruiter', 'hiring', 'emergency'],
  },
  {
    canonicalField: 'contact.phone',
    label: 'Phone',
    aliases: ['phone', 'mobile', 'cell', 'phone number', 'contact number', 'telephone', 'best number', 'mobile number', 'whatsapp number', 'mobile no', 'phone no', 'tel'],
    negativeKeywords: ['emergency', 'reference', 'manager', 'supervisor', 'recruiter', 'hiring'],
    related: ['contact.phoneCountryCode', 'contact.linkedin', 'contact.github'],
  },
  {
    canonicalField: 'contact.phoneDeviceType',
    label: 'Phone Device Type',
    aliases: ['phone device type', 'device type', 'phone type'],
    expectedOptions: ['mobile', 'cell', 'landline', 'home', 'work'],
  },
  {
    canonicalField: 'contact.phoneCountryCode',
    label: 'Phone Country Code',
    aliases: ['country code', 'region code', 'country region code', 'dialing code', 'phone code'],
  },
  {
    canonicalField: 'contact.linkedin',
    label: 'LinkedIn',
    aliases: ['linkedin', 'linkedin url', 'linkedin profile', 'linked in profile', 'linkedin link'],
  },
  {
    canonicalField: 'contact.github',
    label: 'GitHub',
    aliases: ['github', 'github url', 'github profile', 'github account', 'developer profile', 'code repository'],
  },
  {
    canonicalField: 'contact.portfolio',
    label: 'Portfolio',
    aliases: ['portfolio', 'website', 'personal website', 'portfolio url', 'portfolio site', 'personal site'],
  },
  {
    canonicalField: 'contact.link1',
    label: 'Link 1',
    aliases: ['link 1', 'link1', 'url 1', 'social link 1', 'supporting link 1'],
  },
  {
    canonicalField: 'contact.link2',
    label: 'Link 2',
    aliases: ['link 2', 'link2', 'url 2', 'social link 2', 'supporting link 2'],
  },
  {
    canonicalField: 'contact.link3',
    label: 'Link 3',
    aliases: ['link 3', 'link3', 'url 3', 'social link 3', 'supporting link 3'],
  },
  {
    canonicalField: 'address.currentLocation',
    label: 'Location',
    aliases: ['location', 'current location', 'residence', 'home city', 'city and state'],
    negativeKeywords: ['office', 'job', 'work', 'company', 'branch'],
  },
  {
    canonicalField: 'address.currentCity',
    label: 'City',
    aliases: ['city', 'current city', 'city or town', 'town', 'city town', 'municipality', 'hometown', 'city / town', 'work location', 'preferred location', 'preferred work location', 'work city', 'job location'],
  },
  {
    canonicalField: 'address.country',
    label: 'Country',
    aliases: ['country', 'country of residence', 'residing country', 'country region', 'nationality country', 'what country are you located in'],
  },
  {
    canonicalField: 'address.line1',
    label: 'Address Line 1',
    aliases: ['address line 1', 'address 1', 'street address', 'street', 'address line one', 'primary address', 'street / house number', 'house number'],
  },
  {
    canonicalField: 'address.line2',
    label: 'Address Line 2',
    aliases: ['address line 2', 'address 2', 'apt suite', 'apartment', 'suite', 'address line two'],
  },
  {
    canonicalField: 'address.line3',
    label: 'Address Line 3',
    aliases: ['address line 3', 'address 3', 'address line three'],
  },
  {
    canonicalField: 'address.pinCode',
    label: 'Pin Code',
    aliases: ['pin code', 'zip code', 'postal code', 'postcode', 'zip', 'pin', 'pincode'],
  },
  {
    canonicalField: 'address.state',
    label: 'State',
    aliases: ['state', 'province', 'region', 'state province', 'state territory'],
  },
  {
    canonicalField: 'preferences.salary',
    label: 'Salary',
    aliases: ['salary', 'compensation', 'salary expectations', 'ctc', 'cost to company', 'annual salary'],
  },
  {
    canonicalField: 'preferences.noticePeriod',
    label: 'Notice Period',
    aliases: ['notice period', 'availability', 'start date', 'when can you start', 'joining date', 'earliest start', 'how soon can you join', 'available to join', 'joining availability'],
    expectedOptions: ['immediate', 'immediate joiner', '10-15 days', '15-30 days', '30 days', '30 to 45 days', '45 to 60 days', '60 days', '90 days', 'less than 30 days'],
  },
  {
    canonicalField: 'preferences.workMode',
    label: 'Work Mode',
    aliases: ['work mode', 'remote', 'hybrid', 'onsite', 'on site', 'work preference', 'work arrangement'],
  },
  {
    canonicalField: 'experience.years',
    label: 'Years of Experience',
    aliases: ['how many years', 'total experience', 'years of relevant experience', 'year of experience', 'years of experience', 'work experience', 'relevant experience', 'years experience', 'yoe', 'no of years experience', 'professional experience', 'current profession type', 'profession type', 'experience type', 'career level', 'job level', 'seniority level', 'work level', 'current level'],
    expectedOptions: ['fresher', 'internship', 'junior', 'mid-level', 'senior', '1-2 yr', '3-5 yr', '5-10 yr', 'entry level', 'executive'],
    negativeKeywords: [],
  },
  {
    canonicalField: 'education.college',
    label: 'College/University',
    aliases: ['college', 'university', 'school', 'institution', 'college name', 'school name', 'share your school name', 'what school did you attend'],
  },
  {
    canonicalField: 'education.degree',
    label: 'Degree/Branch',
    aliases: ['degree', 'program', 'course', 'highest level of education'],
    negativeKeywords: ['bank', 'office', 'branch office'],
  },
  {
    canonicalField: 'education.graduationYear',
    label: 'Graduation Year',
    aliases: ['graduation year', 'year of graduation', 'passing year', 'class of', 'grad year', 'when did you graduate'],
  },
  {
    canonicalField: 'contact.resume',
    label: 'Resume/CV',
    aliases: ['resume', 'cv', 'resume link', 'cv link', 'resume url', 'upload resume', 'portfolio link'],
  },
  {
    canonicalField: 'workAuthorization.eligible',
    label: 'Work Authorization',
    aliases: [
      'work authorization',
      'authorized to work',
      'eligible to work',
      'right to work',
      'legally eligible',
      'legally authorized',
      'full time basis',
      'eligible to work on a full time basis',
      'work legally',
    ],
  },
  {
    canonicalField: 'visaStatus.required',
    label: 'Visa Sponsorship',
    aliases: [
      'visa sponsorship',
      'sponsorship',
      'do you require sponsorship',
      'will you require sponsorship',
      'employment visa',
      'require emerson to help you obtain',
      'require visa',
      'need visa sponsorship',
      'immigration sponsorship',
    ],
  },
  {
    canonicalField: 'employment.previousEmployer',
    label: 'Previous Employer',
    aliases: [
      'previously worked for',
      'have you worked for',
      'former employer',
      'previously employed',
      'previous employer',
      'worked for this company',
      'currently work for',
      'employee id',
      'cisco employee id',
      'issued a cisco employee id',
      'issued an employee id'
    ],
  },
  {
    canonicalField: 'employment.currentEmployer',
    label: 'Current Employer',
    aliases: ['current employer', 'current company', 'employer name', 'company name'],
  },
  {
    canonicalField: 'employment.currentJobTitle',
    label: 'Current Job Title',
    aliases: ['current job title', 'job title', 'position title', 'current role', 'current title', 'designation'],
    negativeKeywords: ['salutation', 'prefix'],
  },
  {
    canonicalField: 'employment.currentCTC',
    label: 'Current CTC',
    aliases: ['current ctc', 'current compensation', 'current salary', 'present salary', 'current base pay'],
  },
  {
    canonicalField: 'preferences.expectedCTC',
    label: 'Expected CTC',
    aliases: ['expected ctc', 'expected compensation', 'expected salary', 'desired salary', 'salary expectation', 'expected ctc / annum', 'ctc per annum', 'expected package', 'expected annual salary', 'expected annual ctc'],
  },
  {
    canonicalField: 'consent.backgroundCheck',
    label: 'Background Check',
    aliases: ['background check', 'background investigation', 'background screening', 'reference check'],
  },
  {
    canonicalField: 'consent.drugTest',
    label: 'Drug Test',
    aliases: ['drug test', 'drug screening', 'substance abuse policy'],
  },
  {
    canonicalField: 'custom.freeText',
    label: 'Free Text Answer / Role',
    aliases: ['why do you want to work here', 'tell us about yourself', 'describe a challenge', 'why should we hire you', 'additional information', 'cover letter', 'which field best describes your background', 'which sub-field(s) best describes your background', 'applying for', 'role applying for', 'position applying for', 'looking for', 'what are you looking for', 'what role are you applying for', 'job role', 'desired role', 'position of interest', 'area of interest'],
  },

  {
    canonicalField: 'custom.answer',
    label: 'Custom Answer',
    aliases: ['why do you want to work here', 'tell us about yourself', 'describe a challenge', 'why should we hire you', 'additional information', 'cover letter', 'custom question', 'additional question'],
  },
  {
    canonicalField: 'consent.generic',
    label: 'Consent',
    aliases: [
      'i agree',
      'i consent',
      'agree to receive',
      'agree to terms',
      'accept terms',
      'opt in',
      'receive updates',
      'receive alerts',
      'receive job information',
      'newsletter',
      'marketing emails',
      'marketing',
      'promotional',
      'promotional emails'
    ],
  },
  {
    canonicalField: 'consent.communications',
    label: 'Communication Consent',
    aliases: [
      'send sms',
      'send email',
      'send emails',
      'send whatsapp',
      'whatsapp',
      'sms messages',
      'text messages',
      'whatsapp messages'
    ],
  },
  {
    canonicalField: 'experience.previousEmployee',
    label: 'Previous Employee',
    aliases: [
      'issued employee id',
      'issued a cisco employee id',
      'worked here before',
      'previously employed',
      'former employee',
      'previous employee'
    ],
    expectedOptions: ['yes', 'no']
  },


  // ── A1 Backlog canonical fields ────────────────────────────────────────────
  {
    canonicalField: 'education.10thMarks',
    label: '10th Marks',
    aliases: ['10th marks', '10th percentage', '10th score', '10th grade', 'tenth marks', 'ssc marks', 'high school marks'],
  },
  {
    canonicalField: 'education.12thMarks',
    label: '12th Marks',
    aliases: ['12th marks', '12th percentage', '12th score', '12th grade', 'twelfth marks', 'hsc marks', 'higher secondary marks'],
  },
  {
    canonicalField: 'education.qualification',
    label: 'Highest Qualification',
    aliases: ['qualification', 'highest qualification', 'education level', 'degree level'],
  },
  {
    canonicalField: 'education.percentage',
    label: 'Percentage',
    aliases: ['percentage', 'course marks obtained', 'last course marks obtained', 'last course marks', 'last course percentage', 'final year percentage', 'final year marks', 'b tech cgpa', 'btech cgpa', 'degree cgpa', 'degree percentage', 'degree marks', 'b.e marks', 'be marks'],
  },
  {
    canonicalField: 'education.gpa',
    label: 'GPA',
    aliases: [
      'gpa',
      'grade point average',
      'cgpa',
      'cumulative gpa',
      'academic score',
      'academic grade',
    ],
  },
  {
    canonicalField: 'education.fieldOfStudy',
    label: 'Field of Study',
    aliases: [
      'field of study',
      'major',
      'branch',
      'concentration',
      'specialization',
      'study major',
      'area of study',
      'academic major',
    ],
    negativeKeywords: ['work', 'job', 'role'],
  },
  {
    canonicalField: 'employment.reasonForLeaving',
    label: 'Reason for Leaving',
    aliases: [
      'reason for leaving',
      'why did you leave',
      'why are you leaving',
      'reason for departure',
      'separation reason',
      'left because',
    ],
  },
  {
    canonicalField: 'employment.referralSource',
    label: 'Referral Source',
    aliases: [
      'referral source',
      'how did you hear about us',
      'source',
      'referral',
      'referred by',
      'where did you hear',
      'how did you know about this',
      'where did you hear about us',
      'referral',
      'referral code',
      'referral code optional',
      'how did you find this position',
      'source of application',
      'how did you learn about',
      'where did you hear',
    ],
  },
  {
    canonicalField: 'employment.referralName',
    label: 'Referral Name',
    aliases: [
      'referral name',
      'referred by',
      'who referred you',
      'employee referral',
      'referrer name',
      'name of referral',
    ],
    negativeKeywords: ['emergency', 'supervisor', 'manager'],
  },
  {
    canonicalField: 'contact.twitter',
    label: 'Twitter / X',
    aliases: [
      'twitter',
      'twitter url',
      'twitter handle',
      'x profile',
      'x handle',
      'twitter profile',
      '@twitter',
    ],
  },
  {
    canonicalField: 'contact.stackoverflow',
    label: 'Stack Overflow',
    aliases: [
      'stack overflow',
      'stackoverflow',
      'stackoverflow profile',
      'stack overflow url',
      'developer community',
    ],
  },
  {
    canonicalField: 'contact.behance',
    label: 'Behance',
    aliases: [
      'behance',
      'behance url',
      'behance profile',
      'design portfolio',
      'creative portfolio',
    ],
  },
];

export function normalizeSemantic(value: string) {
  let v = normalize(value);
  // Strip common polite filler prefixes to allow exact alias matching on placeholders
  v = v.replace(/^(please\s+)?(enter\s+)?(your\s+)?/, '').trim();
  v = v.replace(/^(type\s+)?(your\s+)?/, '').trim();
  v = v.replace(/^(select\s+)?(your\s+)?/, '').trim();
  v = v.replace(/^(provide\s+)?(your\s+)?/, '').trim();
  v = v.replace(/\s+here$/, '').trim();
  return v;
}

/** Tokenize a normalized string into words */
function tokenize(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** Check if all tokens of a phrase appear as whole words in the text, in order */
function containsWholePhrase(textTokens: string[], phraseTokens: string[]): boolean {
  if (phraseTokens.length === 0) return false;
  // Find the first token of the phrase, then check the rest are contiguous
  for (let i = 0; i <= textTokens.length - phraseTokens.length; i++) {
    let match = true;
    for (let j = 0; j < phraseTokens.length; j++) {
      if (textTokens[i + j] !== phraseTokens[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

/** Check if ANY negative keyword appears as a whole word in the text */
function hasNegativeKeyword(textTokens: string[], negativeKeywords: string[]): boolean {
  for (const neg of negativeKeywords) {
    const negTokens = tokenize(normalize(neg));
    if (containsWholePhrase(textTokens, negTokens)) return true;
  }
  return false;
}

// Section context: maps section heading keywords → allowed canonicalField prefixes.
// Empty array = NOTHING is allowed (full block).
// Undefined section = no restriction applied.
const sectionContextMap: Record<string, string[]> = {
  // ── Fully blocked sections ──────────────────────────────────
  'reference': [],
  'references': [],
  'emergency': [],
  'emergency contact': [],
  // ── Allowlisted sections ────────────────────────────────────
  'personal': ['personal.', 'contact.'],
  'contact': ['contact.', 'personal.'],
  'education': ['education.'],
  'academic': ['education.'],
  'experience': ['experience.', 'employment.'],
  'work experience': ['experience.', 'employment.'],
  'employment': ['employment.', 'experience.'],
  'diversity': ['diversity.'],
  'eeo': ['diversity.'],
  'equal employment': ['diversity.'],
  'address': ['address.'],
  'location': ['address.'],
};

export function lookupSemanticNode(text: string, label?: string, sectionHeading?: string): SemanticNode | null {
  const normalized = normalize(text);
  if (!normalized) return null;

  const textTokens = tokenize(normalized);
  // labelTokens are used for single-token gate checks (the actual form label, not nearbyText)
  const labelTokens = label ? tokenize(normalize(label)) : textTokens;
  const sectionTokens = sectionHeading ? tokenize(normalize(sectionHeading)) : [];
  const sectionNormalized = sectionHeading ? normalize(sectionHeading) : '';

  // Section Context Gate: find the most specific matching section key
  if (sectionTokens.length > 0) {
    for (const [sectionKey, allowedPrefixes] of Object.entries(sectionContextMap)) {
      const sectionKeyTokens = tokenize(normalize(sectionKey));
      if (containsWholePhrase(sectionTokens, sectionKeyTokens) || sectionNormalized === normalize(sectionKey)) {
        if (allowedPrefixes.length === 0) {
          // Fully blocked section
          return null;
        }
        // This section has an allowlist — will apply it AFTER finding the best node
        // Store it so we can filter below
        break;
      }
    }
  }

  let best: SemanticNode | null = null;
  let bestScore = 0;

  // Single-token gate: bare "name" → personal.fullName ONLY if the label is just "name"
  // (e.g. "Name *", "Your Name") with no other significant tokens
  const labelSignificant = labelTokens.filter(t => t !== 'your' && t.length > 1);
  if (labelSignificant.length === 1 && labelSignificant[0] === 'name') {
    // Check negative keywords against the full text (including nearbyText/sectionHeading)
    const fullNameNode = semanticGraph.find(n => n.canonicalField === 'personal.fullName');
    if (fullNameNode && (!fullNameNode.negativeKeywords || !hasNegativeKeyword(textTokens, fullNameNode.negativeKeywords))) {
      return fullNameNode;
    }
    // If negative keywords matched, return null — do not fall through to other nodes
    return null;
  }
  if (labelSignificant.length === 1 && labelSignificant[0] === 'title') {
    const titleNode = semanticGraph.find(n => n.canonicalField === 'personal.title');
    if (titleNode && (!titleNode.negativeKeywords || !hasNegativeKeyword(textTokens, titleNode.negativeKeywords))) {
      return titleNode;
    }
    return null;
  }

  for (const node of semanticGraph) {
    const candidates = Array.from(new Set([node.label, ...node.aliases].map(normalize)));
    let score = 0;

    for (const candidate of candidates) {
      const candidateTokens = tokenize(candidate);
      if (candidateTokens.length === 0) continue;

      if (normalized === candidate) {
        // Exact full-text match — highest confidence
        score += 50;
      } else if (containsWholePhrase(textTokens, candidateTokens)) {
        // All tokens of the alias appear as whole words in the text
        // Weight by phrase length — longer phrases are more specific
        score += candidateTokens.length * 8;
        if (containsWholePhrase(labelTokens, candidateTokens)) {
          // Strongly prioritize matches found in the specific field label/id
          score += 30;
        }
      }
      // No substring matching — "state" must NOT match "statement"
    }

    // Apply negative keyword penalty: if negative keywords hit, reject entirely
    if (score > 0 && node.negativeKeywords && hasNegativeKeyword(textTokens, node.negativeKeywords)) {
      score = 0;
    }

    if (score > bestScore) {
      best = node;
      bestScore = score;
    }
  }

  // Apply section allowlist: if section has a non-empty allowlist, reject nodes whose
  // canonicalField prefix is not explicitly allowed in that section.
  if (best !== null && sectionTokens.length > 0) {
    for (const [sectionKey, allowedPrefixes] of Object.entries(sectionContextMap)) {
      if (sectionKey === 'address' && containsWholePhrase(sectionTokens, ['email', 'address'])) continue;
      const sectionKeyTokens = tokenize(normalize(sectionKey));
      if (
        allowedPrefixes.length > 0 &&
        (containsWholePhrase(sectionTokens, sectionKeyTokens) || sectionNormalized === normalize(sectionKey))
      ) {
        const fieldPrefix = best.canonicalField.split('.')[0] + '.';
        const isAllowed = allowedPrefixes.some((prefix) => best!.canonicalField.startsWith(prefix));
        if (!isAllowed) return null;
        break;
      }
    }
  }

  return bestScore > 0 ? best : null;
}

export function getSemanticAliases(canonicalField: CanonicalField): string[] {
  return semanticGraph.find((node) => node.canonicalField === canonicalField)?.aliases ?? [];
}

export function getSemanticOptions(canonicalField: CanonicalField): string[] | undefined {
  return semanticGraph.find((node) => node.canonicalField === canonicalField)?.expectedOptions;
}

// Tripwire: Prevent Canonical Field Collisions (Phase 2 Closeout)
// consumedFields uses canonicalField as the global Map key. If two different semantic nodes
// ever declare the exact same canonicalField, they will silently overwrite each other's array indices.
// If this warning ever fires, we must either namespace canonical fields (e.g. employment.date.start)
// or refactor the consumedFields map to use (section + canonicalField) as the key.
const seenFields = new Set<string>();
for (const node of semanticGraph) {
  if (seenFields.has(node.canonicalField)) {
    throw new Error(`[Universal Autofill] TRIPWIRE: Canonical field collision detected for '${node.canonicalField}'. This will break the consumedFields map. Refactor required.`);
  }
  seenFields.add(node.canonicalField);
}

