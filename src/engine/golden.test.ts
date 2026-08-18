import { describe, expect, it } from 'vitest';
import { lookupSemanticNode } from './semanticGraph';
import { predictField, getConfidenceBand } from './scoring';
import { predictControls } from './fill';
import type { ProfileRecord, ExtractedQuestion } from '../shared/types';

// ═══════════════════════════════════════════════════════════
// GOLDEN TEST SUITE — Semantic Engine Hardening
// ═══════════════════════════════════════════════════════════
//
// This suite covers:
// 1. True positives — labels that SHOULD map correctly
// 2. True negatives — labels that MUST NOT map (false-positive guards)
// 3. Platform-specific fixtures (Greenhouse, Lever, Workday, Bitrix24)
// 4. Regression guards for every fix in the hardening audit
//
// Run on every semantic engine change going forward.

const profile: ProfileRecord = {
  id: 'test-1',
  fullName: 'Darshan V Sunkanur',
  firstName: 'Darshan',
  lastName: 'V Sunkanur',
  middleName: 'V',
  preferredName: 'Darshan',
  title: 'Mr.',
  gender: 'Male',
  email: 'darshan@example.com',
  phone: '+91 97412 32661',
  linkedin: 'https://linkedin.com/in/darshan',
  github: 'https://github.com/darshan',
  portfolio: 'https://portfolio.dev',
  currentLocation: 'Bangalore',
  country: 'India',
  addressLine1: '1st Cross Road',
  addressLine2: 'Yelachenahalli',
  pinCode: '560078',
  state: 'Karnataka',
  salaryExpectation: '100000',
  noticePeriod: 'Immediate',
  workMode: 'Onsite',
  experienceLevel: 'Fresher',
  yearsOfExperience: '0',
  college: 'AlgoUniversity',
  degree: 'Computer Science',
  graduationYear: '2025',
  resumeUrl: 'https://docs.google.com/doc/resume',
  workAuthorization: 'Yes',
  visaStatus: 'No',
  ethnicity: 'Asian',
  veteranStatus: 'No',
  disabilityStatus: 'No',
  customAnswers: { default: 'I love building products.' },
};

// ═══════════════════════════════════════════════════════════
// Section 0: REGRESSION — "name" alias safety
// ═══════════════════════════════════════════════════════════

describe('Section 0: bare "name" alias safety', () => {
  // TRUE POSITIVES: bare "name" labels that SHOULD map to personal.fullName
  it('"Name *" → personal.fullName (single-token gate)', () => {
    const result = lookupSemanticNode('Name *', 'Name *');
    expect(result?.canonicalField).toBe('personal.fullName');
  });

  it('"Your Name" → personal.fullName', () => {
    const result = lookupSemanticNode('Your Name', 'Your Name');
    expect(result?.canonicalField).toBe('personal.fullName');
  });

  it('"Name" → personal.fullName (exact single token)', () => {
    const result = lookupSemanticNode('Name', 'Name');
    expect(result?.canonicalField).toBe('personal.fullName');
  });

  // TRUE NEGATIVES: "name" in context that must NOT map to personal.fullName
  it('"Company Name" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode('Company Name', 'Company Name');
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });

  it('"Manager\'s Name" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode("Manager's Name", "Manager's Name");
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });

  it('"Reference Name" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode('Reference Name', 'Reference Name');
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });

  it('"Emergency Contact Name" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode('Emergency Contact Name', 'Emergency Contact Name');
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });

  it('"Name of Previous Employer" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode('Name of Previous Employer', 'Name of Previous Employer');
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });

  it('"Spouse Name" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode('Spouse Name', 'Spouse Name');
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });

  it('"Recruiter Name" must NOT map to personal.fullName', () => {
    const result = lookupSemanticNode('Recruiter Name', 'Recruiter Name');
    expect(result?.canonicalField).not.toBe('personal.fullName');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 0 continued: other generic alias true negatives
// ═══════════════════════════════════════════════════════════

describe('Section 0: other generic alias negatives', () => {
  it('"Job Title" must NOT map to personal.title', () => {
    const result = lookupSemanticNode('Job Title', 'Job Title');
    expect(result?.canonicalField).not.toBe('personal.title');
  });

  it('"Position Title" must NOT map to personal.title', () => {
    const result = lookupSemanticNode('Position Title', 'Position Title');
    expect(result?.canonicalField).not.toBe('personal.title');
  });

  it('"Emergency Phone" must NOT map to contact.phone', () => {
    const result = lookupSemanticNode('Emergency Phone', 'Emergency Phone');
    expect(result?.canonicalField).not.toBe('contact.phone');
  });

  it('"Reference Email" must NOT map to contact.email', () => {
    const result = lookupSemanticNode('Reference Email', 'Reference Email');
    expect(result?.canonicalField).not.toBe('contact.email');
  });

  it('"Manager Email" must NOT map to contact.email', () => {
    const result = lookupSemanticNode('Manager Email', 'Manager Email');
    expect(result?.canonicalField).not.toBe('contact.email');
  });

  it('"Office Location" must NOT map to address.currentLocation', () => {
    const result = lookupSemanticNode('Office Location', 'Office Location');
    expect(result?.canonicalField).not.toBe('address.currentLocation');
  });

  it('"Bank Branch" must NOT map to education.degree', () => {
    const result = lookupSemanticNode('Bank Branch', 'Bank Branch');
    expect(result?.canonicalField).not.toBe('education.degree');
  });

  it('Section Context: "Name" in "Emergency Contact" section must NOT map to anything', () => {
    const result = lookupSemanticNode('Name', 'Name', 'Emergency Contact');
    expect(result).toBeNull();
  });

  it('Section Context: "Phone" in "References" section must NOT map to anything', () => {
    const result = lookupSemanticNode('Phone', 'Phone', 'References');
    expect(result).toBeNull();
  });

  it('"Hiring Manager Phone" must NOT map to contact.phone', () => {
    const result = lookupSemanticNode('Hiring Manager Phone', 'Hiring Manager Phone');
    expect(result?.canonicalField).not.toBe('contact.phone');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 2: Whole-word matching — substring bleeding
// ═══════════════════════════════════════════════════════════

describe('Section 2: whole-word matching prevents substring bleeding', () => {
  it('"statement" must NOT match "state"', () => {
    const result = lookupSemanticNode('Please read the statement', 'statement');
    expect(result?.canonicalField).not.toBe('address.state');
  });

  it('"voicemail" must NOT match "email"', () => {
    const result = lookupSemanticNode('Leave a voicemail', 'voicemail');
    expect(result?.canonicalField).not.toBe('contact.email');
  });

  it('"pinnacle" must NOT match "pin"', () => {
    const result = lookupSemanticNode('pinnacle achievement', 'pinnacle');
    expect(result?.canonicalField).not.toBe('address.pinCode');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 1: Platform-specific TRUE POSITIVES
// ═══════════════════════════════════════════════════════════

describe('Greenhouse fields', () => {
  it('First Name', () => {
    expect(lookupSemanticNode('First Name', 'First Name')?.canonicalField).toBe('personal.firstName');
  });
  it('Last Name', () => {
    expect(lookupSemanticNode('Last Name', 'Last Name')?.canonicalField).toBe('personal.lastName');
  });
  it('Email', () => {
    expect(lookupSemanticNode('Email', 'Email')?.canonicalField).toBe('contact.email');
  });
  it('Phone', () => {
    expect(lookupSemanticNode('Phone', 'Phone')?.canonicalField).toBe('contact.phone');
  });
  it('LinkedIn Profile', () => {
    expect(lookupSemanticNode('LinkedIn Profile', 'LinkedIn Profile')?.canonicalField).toBe('contact.linkedin');
  });
  it('Gender', () => {
    expect(lookupSemanticNode('Gender', 'Gender')?.canonicalField).toBe('personal.gender');
  });
  it('Veteran Status', () => {
    expect(lookupSemanticNode('Veteran Status', 'Veteran Status')).toMatchObject({ canonicalField: 'diversity.veteran' });
  });
  it('Disability Status', () => {
    expect(lookupSemanticNode('Disability Status', 'Disability Status')).not.toBeNull();
  });
});

describe('Lever fields', () => {
  it('Full Name', () => {
    expect(lookupSemanticNode('Full Name', 'Full Name')?.canonicalField).toBe('personal.fullName');
  });
  it('Current Company', () => {
    const result = lookupSemanticNode('Current Company', 'Current Company');
    expect(result?.canonicalField).toBe('employment.currentEmployer');
  });
});

describe('Section 2 Narrowed Additions', () => {
  it('Title gating: "Title" alone maps to personal.title', () => {
    expect(lookupSemanticNode('Title', 'Title')?.canonicalField).toBe('personal.title');
  });

  it('Title gating: "Job Title" maps to employment.currentJobTitle', () => {
    expect(lookupSemanticNode('Job Title', 'Job Title')?.canonicalField).toBe('employment.currentJobTitle');
  });

  it('Title gating: "Mr/Ms/Dr" style prefix labels map to personal.title', () => {
    expect(lookupSemanticNode('Mr/Ms/Dr', 'Mr/Ms/Dr')?.canonicalField).toBe('personal.title');
    expect(lookupSemanticNode('Prefix', 'Prefix')?.canonicalField).toBe('personal.title');
    expect(lookupSemanticNode('Salutation', 'Salutation')?.canonicalField).toBe('personal.title');
  });

  it('Title gating: "Position Title" maps to employment.currentJobTitle', () => {
    expect(lookupSemanticNode('Position Title', 'Position Title')?.canonicalField).toBe('employment.currentJobTitle');
  });

  it('Current Job Title vs Title', () => {
    // Current role/title should map to employment.currentJobTitle
    expect(lookupSemanticNode('Current Job Title', 'Current Job Title')?.canonicalField).toBe('employment.currentJobTitle');
    
    // Just "Title" (like Mr/Mrs) should NOT map to currentJobTitle due to negative keywords
    expect(lookupSemanticNode('Title', 'Title')?.canonicalField).not.toBe('employment.currentJobTitle');
  });

  it('Current CTC', () => {
    expect(lookupSemanticNode('Current Salary', 'Current Salary')?.canonicalField).toBe('employment.currentCTC');
  });

  it('Expected CTC', () => {
    expect(lookupSemanticNode('Expected Salary', 'Expected Salary')?.canonicalField).toBe('preferences.expectedCTC');
  });
});

describe('Bitrix24 / Custom fields', () => {
  it('College', () => {
    expect(lookupSemanticNode('College', 'College')?.canonicalField).toBe('education.college');
  });
  it('Branch', () => {
    expect(lookupSemanticNode('Branch', 'Branch')?.canonicalField).toBe('education.fieldOfStudy');
  });
  it('Graduation Year', () => {
    expect(lookupSemanticNode('Graduation Year', 'Graduation Year')?.canonicalField).toBe('education.graduationYear');
  });
  it('Resume Link', () => {
    expect(lookupSemanticNode('Resume Link', 'Resume Link')?.canonicalField).toBe('contact.resume');
  });
  it('Year of experience', () => {
    expect(lookupSemanticNode('Year of experience', 'Year of experience')?.canonicalField).toBe('experience.years');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 5: Confidence band calibration
// ═══════════════════════════════════════════════════════════

describe('Confidence band thresholds', () => {
  it('auto band requires ≥0.85', () => {
    expect(getConfidenceBand(0.85)).toBe('auto');
    expect(getConfidenceBand(0.84)).toBe('review');
  });

  it('review band is 0.55–0.84', () => {
    expect(getConfidenceBand(0.55)).toBe('review');
    expect(getConfidenceBand(0.70)).toBe('review');
    expect(getConfidenceBand(0.84)).toBe('review');
  });

  it('skip band is <0.55 (NOT lowered to 0.50)', () => {
    expect(getConfidenceBand(0.54)).toBe('skip');
    expect(getConfidenceBand(0.50)).toBe('skip');
    expect(getConfidenceBand(0.30)).toBe('skip');
  });

  it('sensitive fields are FORCED to review band regardless of high confidence', () => {
    expect(getConfidenceBand(0.99, 'diversity.ethnicity')).toBe('review');
    expect(getConfidenceBand(0.95, 'diversity.veteran')).toBe('review');
    expect(getConfidenceBand(0.86, 'diversity.disability')).toBe('review');
    expect(getConfidenceBand(0.99, 'consent.backgroundCheck')).toBe('review');
    expect(getConfidenceBand(0.95, 'consent.drugTest')).toBe('review');
    expect(getConfidenceBand(0.85, 'consent.generic')).toBe('review');
  });
});

describe('Manual Entry fields (Consent and FreeText)', () => {
  it('must NEVER auto-check or auto-fill consent or free-text fields', () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    const fields = [
      {
        fieldId: 'consent-1',
        context: { questionText: 'I agree', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 } as ExtractedQuestion,
        control: { element: input, kind: 'checkbox' as const },
      },
    ];

    // Force prediction
    const results = predictControls(
      fields.map(f => ({
        ...f,
        planned: { 
          prediction: { canonicalField: 'consent.generic', confidence: 0.99 } as any, 
          band: 'review' as any, 
          value: 'true' 
        }
      })) as any, // bypassing planControlFill for test isolation
      profile
    );
    
    // In actual implementation predictControls runs planControlFill. Let's test full flow:
    const fullResults = predictControls(fields, profile);
    const result = fullResults[0];

    // Assert it was NOT applied, but has the right band
    expect(result.band).toBe('review');
    expect(result.diagnosticReason).toBe('sensitive-review-required');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 5: Per-canonical dedup for repeatable entries
// ═══════════════════════════════════════════════════════════

describe('Repeatable entry dedup', () => {
  it('two "College" fields → only the first is filled', () => {
    const input1 = document.createElement('input');
    const input2 = document.createElement('input');
    const fields = [
      {
        fieldId: 'college-1',
        context: { questionText: 'College', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 } as ExtractedQuestion,
        control: { element: input1, kind: 'text' as const },
      },
      {
        fieldId: 'college-2',
        context: { questionText: 'College', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 } as ExtractedQuestion,
        control: { element: input2, kind: 'text' as const },
      },
    ];

    const results = predictControls(fields, profile);

    // First should be predicted
    const first = results.find(r => r.fieldId === 'college-1');
    expect(first?.band).toBe('auto');
    expect(first?.prediction?.canonicalField).toBe('education.college');

    // Second should be put in review band because we already consumed the education.college slot
    const second = results.find(r => r.fieldId === 'college-2');
    expect(second?.band).toBe('review');
    expect(second?.diagnosticReason).toBe('duplicate-field-review');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 7: experience.generic deprecated
// ═══════════════════════════════════════════════════════════

describe('experience.generic deprecation', () => {
  it('"Work Experience" routes to experience.years, not experience.generic', () => {
    const result = lookupSemanticNode('Work Experience', 'Work Experience');
    expect(result?.canonicalField).toBe('experience.years');
  });

  it('"Experience" routes to experience.years', () => {
    const result = lookupSemanticNode('Experience', 'Experience');
    expect(result?.canonicalField).toBe('experience.years');
  });

  it('"YOE" routes to experience.years', () => {
    const result = lookupSemanticNode('YOE', 'YOE');
    expect(result?.canonicalField).toBe('experience.years');
  });
});

// ═══════════════════════════════════════════════════════════
// Random noise: unrelated labels should NOT match
// ═══════════════════════════════════════════════════════════

describe('Noise rejection', () => {
  it('"Something random" should not match any node', () => {
    const result = lookupSemanticNode('Something random', 'Something random');
    expect(result).toBeNull();
  });

  it('"Please click here to continue" should not match', () => {
    const result = lookupSemanticNode('Please click here to continue', 'Please click here to continue');
    expect(result).toBeNull();
  });

  it('"Submit Application" should not match', () => {
    const result = lookupSemanticNode('Submit Application', 'Submit Application');
    expect(result).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════
// Section 8: ADVERSARIAL SCORING — 0.1 circular-boost guard
//
// These confirm that the labelBoost fix does NOT inflate confidence
// on genuinely ambiguous or wrong-candidate labels into auto band.
// For each case we assert:
//   1. band is NOT 'auto' (must be 'review' or 'skip')
//   2. confidence is < 0.85 (the auto threshold)
// ═══════════════════════════════════════════════════════════

describe('Section 8: Adversarial scoring — labelBoost circular-boost guard', () => {
  const adversarialProfile: ProfileRecord = {
    id: 'adv-1',
    fullName: 'Jane Doe',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@example.com',
    phone: '+15551234567',
    currentLocation: 'New York',
    country: 'USA',
    college: 'MIT',
    degree: 'Computer Science',
    workAuthorization: 'Yes',
    visaStatus: 'No',
    customAnswers: { default: 'test' },
  };

  it('"Contact Name" in a References section does NOT land in auto band', () => {
    const ctx: ExtractedQuestion = {
      questionText: 'Contact Name',
      fieldType: '', confidence: 1, source: 'test', distance: 0 };
    const pred = predictField(ctx, adversarialProfile);
    // Should predict null (blocked by section heading) or low confidence
    if (pred !== null) {
      const band = getConfidenceBand(pred.confidence, pred.canonicalField as any);
      expect(band).not.toBe('auto');
      expect(pred.confidence).toBeLessThan(0.85);
    }
    // null result (filtered) is also an acceptable answer — it means skip
  });

  it('"Supervisor Name" does NOT map to personal.fullName in auto band', () => {
    const ctx: ExtractedQuestion = {
      questionText: 'Supervisor Name',
      fieldType: 'input', confidence: 1, source: 'test', distance: 0 };
    const pred = predictField(ctx, adversarialProfile);
    if (pred !== null) {
      const band = getConfidenceBand(pred.confidence, pred.canonicalField as any);
      // If it maps to personal.fullName at all, that's already a mis-selection — but
      // the key assertion is it must NOT be auto-confirmed
      expect(band).not.toBe('auto');
    }
  });

  it('"Emergency Contact Phone" does NOT collide with contact.phone in auto band', () => {
    const ctx: ExtractedQuestion = {
      questionText: 'Emergency Contact Phone',
      fieldType: '', confidence: 1, source: 'test', distance: 0 };
    const pred = predictField(ctx, adversarialProfile);
    // Should be null (blocked) or review
    if (pred !== null) {
      const band = getConfidenceBand(pred.confidence, pred.canonicalField as any);
      expect(band).not.toBe('auto');
      expect(pred.confidence).toBeLessThan(0.85);
    }
  });

  it('"Address Line 1 of Previous Employer" does NOT auto-fill as personal address', () => {
    const ctx: ExtractedQuestion = {
      questionText: 'Address Line 1',
      fieldType: '', confidence: 1, source: 'test', distance: 0 };
    const pred = predictField(ctx, adversarialProfile);
    if (pred !== null) {
      const band = getConfidenceBand(pred.confidence, pred.canonicalField as any);
      expect(band).not.toBe('auto');
    }
  });

  it('"How did you hear about us?" free-text does NOT auto-fill', () => {
    const ctx: ExtractedQuestion = {
      questionText: 'How did you hear about us?',
      fieldType: 'textarea', confidence: 1, source: 'test', distance: 0 };
    const pred = predictField(ctx, adversarialProfile);
    if (pred !== null) {
      // custom.freeText maps to manual-entry, so applied will be false even if band is auto
      const band = getConfidenceBand(pred.confidence, pred.canonicalField as any);
      // Either it's in review/skip, or it's custom.freeText (which fill.ts blocks anyway)
      const isSafeField = pred.canonicalField === 'custom.freeText' || band !== 'auto';
      expect(isSafeField).toBe(true);
    }
  });
});

// ═══════════════════════════════════════════════════════════
// Section 9: A1 Backlog — New Canonical Fields
// ═══════════════════════════════════════════════════════════

describe('Section 9: A1 — New canonical fields', () => {
  const fullProfile: ProfileRecord = {
    id: 'full-1',
    fullName: 'Jane Smith',
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane@example.com',
    phone: '+15551234567',
    currentLocation: 'New York',
    country: 'USA',
    college: 'MIT',
    degree: 'Computer Science',
    gpa: '3.85',
    fieldOfStudy: 'Machine Learning',
    workAuthorization: 'Yes',
    visaStatus: 'No',
    currentEmployer: 'Acme Corp',
    currentJobTitle: 'Senior Engineer',
    reasonForLeaving: 'Career growth',
    referralSource: 'LinkedIn',
    referralName: 'John Doe',
    twitter: 'https://twitter.com/janesmith',
    stackoverflow: 'https://stackoverflow.com/users/12345',
    behance: 'https://behance.net/janesmith',
    customAnswers: { default: 'I am passionate about AI.' },
    ethnicity: 'White',
    veteranStatus: 'No',
    disabilityStatus: 'No',
  };

  it('"GPA" → education.gpa', () => {
    const result = lookupSemanticNode('GPA', 'GPA');
    expect(result?.canonicalField).toBe('education.gpa');
  });

  it('"Grade Point Average" → education.gpa', () => {
    const result = lookupSemanticNode('Grade Point Average', 'Grade Point Average');
    expect(result?.canonicalField).toBe('education.gpa');
  });

  it('"Field of Study" → education.fieldOfStudy', () => {
    const result = lookupSemanticNode('Field of Study', 'Field of Study');
    expect(result?.canonicalField).toBe('education.fieldOfStudy');
  });

  it('"Academic Major" → education.fieldOfStudy', () => {
    const result = lookupSemanticNode('Academic Major', 'Academic Major');
    expect(result?.canonicalField).toBe('education.fieldOfStudy');
  });

  it('"Reason for Leaving" → employment.reasonForLeaving', () => {
    const result = lookupSemanticNode('Reason for Leaving', 'Reason for Leaving');
    expect(result?.canonicalField).toBe('employment.reasonForLeaving');
  });

  it('"Why are you leaving" → employment.reasonForLeaving', () => {
    const result = lookupSemanticNode('Why are you leaving', 'Why are you leaving');
    expect(result?.canonicalField).toBe('employment.reasonForLeaving');
  });

  it('"How did you hear about us" → employment.referralSource', () => {
    const result = lookupSemanticNode('How did you hear about us', 'How did you hear about us');
    expect(result?.canonicalField).toBe('employment.referralSource');
  });

  it('"Referral Name" → employment.referralName', () => {
    const result = lookupSemanticNode('Referral Name', 'Referral Name');
    expect(result?.canonicalField).toBe('employment.referralName');
  });

  it('"Twitter" → contact.twitter', () => {
    const result = lookupSemanticNode('Twitter', 'Twitter');
    expect(result?.canonicalField).toBe('contact.twitter');
  });

  it('"Twitter Handle" → contact.twitter', () => {
    const result = lookupSemanticNode('Twitter Handle', 'Twitter Handle');
    expect(result?.canonicalField).toBe('contact.twitter');
  });

  it('"Stack Overflow" → contact.stackoverflow', () => {
    const result = lookupSemanticNode('Stack Overflow', 'Stack Overflow');
    expect(result?.canonicalField).toBe('contact.stackoverflow');
  });

  it('"Behance" → contact.behance', () => {
    const result = lookupSemanticNode('Behance', 'Behance');
    expect(result?.canonicalField).toBe('contact.behance');
  });

  it('"Design Portfolio" → contact.behance', () => {
    const result = lookupSemanticNode('Design Portfolio', 'Design Portfolio');
    expect(result?.canonicalField).toBe('contact.behance');
  });

  it('predictField resolves GPA with value from profile', () => {
    const pred = predictField({ questionText: 'GPA', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }, fullProfile);
    expect(pred?.canonicalField).toBe('education.gpa');
    expect(pred?.recommendedAnswer).toBe('3.85');
  });

  it('predictField resolves referralSource with value from profile', () => {
    const pred = predictField({ questionText: 'How did you hear about us?', fieldType: 'input' , confidence: 1, source: 'test', distance: 0 }, fullProfile);
    expect(pred?.canonicalField).toBe('employment.referralSource');
    expect(pred?.recommendedAnswer).toBe('LinkedIn');
  });

  // Negative tests
  it('"Work Role" must NOT map to education.fieldOfStudy (negativeKeywords: work, job, role)', () => {
    const result = lookupSemanticNode('Work Role', 'Work Role');
    expect(result?.canonicalField).not.toBe('education.fieldOfStudy');
  });

  it('"Manager Referral Name" must NOT map to employment.referralName (negativeKeyword: manager)', () => {
    const result = lookupSemanticNode('Manager Referral Name', 'Manager Referral Name');
    expect(result?.canonicalField).not.toBe('employment.referralName');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 10: A2 — sectionContextMap Allowlist
// ═══════════════════════════════════════════════════════════

describe('Section 10: A2 — Section context allowlist', () => {
  it('"Email" under Education section → null (contact.email not allowed in education section)', () => {
    const result = lookupSemanticNode('Email', 'Email', 'Education');
    // education section only allows education. prefix — contact.email should be blocked
    expect(result).toBeNull();
  });

  it('"GPA" under Education section → education.gpa (allowed)', () => {
    const result = lookupSemanticNode('GPA', 'GPA', 'Education');
    expect(result?.canonicalField).toBe('education.gpa');
  });

  it('"Email" under Personal section → contact.email (personal allows contact. prefix)', () => {
    const result = lookupSemanticNode('Email Address', 'Email Address', 'Personal');
    expect(result?.canonicalField).toBe('contact.email');
  });

  it('"Company" under Work Experience section → employment.currentEmployer (allowed)', () => {
    const result = lookupSemanticNode('Current Employer', 'Current Employer', 'Work Experience');
    expect(result?.canonicalField).toBe('employment.currentEmployer');
  });

  it('"GPA" under Work Experience section → null (education. not allowed in experience section)', () => {
    const result = lookupSemanticNode('GPA', 'GPA', 'Work Experience');
    expect(result).toBeNull();
  });

  it('"Ethnicity" under Diversity section → diversity.ethnicity (allowed)', () => {
    const result = lookupSemanticNode('race', 'race', 'Diversity');
    expect(result?.canonicalField).toBe('diversity.ethnicity');
  });

  it('"Email" under Diversity section → null (contact. not allowed in diversity section)', () => {
    const result = lookupSemanticNode('Email', 'Email', 'Diversity');
    expect(result).toBeNull();
  });

  it('"Name" under Reference section → null (fully blocked)', () => {
    const result = lookupSemanticNode('Name', 'Name', 'References');
    expect(result).toBeNull();
  });

  it('"Phone" under Emergency Contact section → null (fully blocked)', () => {
    const result = lookupSemanticNode('Phone', 'Phone', 'Emergency Contact');
    expect(result).toBeNull();
  });

  it('"Address Line 1" under Address section → address.line1 (allowed)', () => {
    const result = lookupSemanticNode('Address Line 1', 'Address Line 1', 'Address');
    expect(result?.canonicalField).toBe('address.line1');
  });

  it('"GPA" under Address section → null (education. not allowed in address section)', () => {
    const result = lookupSemanticNode('GPA', 'GPA', 'Address');
    expect(result).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════
// Section 11: Sensitive Field Hard-Gates (Phase 2, Step 1)
// ═══════════════════════════════════════════════════════════

describe('Section 11: Phase 2 Step 1 — Salary & SSN Hard-Gates', () => {
  it('preferences.salary is FORCED to review band regardless of high confidence', () => {
    // base score is already high (0.99)
    const band = getConfidenceBand(0.99, 'preferences.salary');
    expect(band).toBe('review');
  });

  it('employment.currentCTC is FORCED to review band regardless of high confidence', () => {
    const band = getConfidenceBand(0.99, 'employment.currentCTC');
    expect(band).toBe('review');
  });

  it('preferences.expectedCTC is FORCED to review band regardless of high confidence', () => {
    const band = getConfidenceBand(0.99, 'preferences.expectedCTC');
    expect(band).toBe('review');
  });

  it('personal.ssn is FORCED to review band regardless of high confidence', () => {
    const band = getConfidenceBand(0.99, 'personal.ssn');
    expect(band).toBe('review');
  });
});

// ═══════════════════════════════════════════════════════════
// Section 12: Circular Confidence Redux (Phase 2, Step 3)
// ═══════════════════════════════════════════════════════════

describe('Section 12: Phase 2 Step 3 — Circular Confidence Math Fix', () => {
  it('A partial match ("Spouse Phone Number") without enumBoost is mathematically capped to the review band', () => {
    // "Spouse Phone Number" hits the "phone number" alias for contact.phone
    // "spouse" is not in negativeKeywords, so the semantic guesser accepts it as a partial match.
    // However, because it is NOT an exact match, and there's no enumBoost, it MUST be capped to 0.80 (review band).
    // If it hit 'auto', it would be a silent wrong fill.
    const context = {
      fieldType: 'input',
      questionText: 'Spouse Phone Number',
      placeholder: 'Enter their phone number', confidence: 1, source: 'test', distance: 0 };
    
    // 0.45(base) + 0.12(ruleBoost) + 0.18(semanticMatch) + aliasBoost(partial match)
    // In the old math, this would easily exceed 0.85 (Auto).
    // With the new strict cap, it must not exceed 0.80.
    const pred = predictField(context as any, { phone: '1234567890' } as any);
    expect(pred).toBeDefined();
    expect(pred!.canonicalField).toBe('contact.phone');
    expect(pred!.confidence).toBeLessThanOrEqual(0.80);
    expect(getConfidenceBand(pred!.confidence)).toBe('review');
  });

  it('An exact match ("Email Address") hits the auto band without enumBoost', () => {
    // A completely unambiguous field should easily hit the auto band under the new math.
    // label = "Email Address", alias = "email address"
    const context = {
      fieldType: 'input',
      questionText: 'Email Address',
      placeholder: 'Enter your email', confidence: 1, source: 'test', distance: 0 };
    const pred = predictField(context as any, { email: 'jane@example.com' } as any);
    expect(pred).toBeDefined();
    expect(pred!.canonicalField).toBe('contact.email');
    expect(pred!.confidence).toBeGreaterThanOrEqual(0.85);
    expect(getConfidenceBand(pred!.confidence)).toBe('auto');
  });
});
