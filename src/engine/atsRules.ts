/**
 * Layer 1 — ATS Rule Engine
 *
 * Hardcoded lookup table of known ATS-specific field name/id patterns → FieldIntent + CanonicalField.
 * This runs FIRST in the pipeline and has highest confidence when it matches.
 *
 * Covers: Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Taleo, Phenom, and generic patterns.
 */

import type { CanonicalField, ExtractedQuestion, FieldIntent } from '../shared/types';

export interface AtsRuleMatch {
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

interface AtsRule {
  /** Regex tested against nameAttr or idAttr (lowercased) */
  pattern: RegExp;
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

/**
 * Ordered list of ATS rules. Earlier rules take priority.
 * Patterns are tested against the lowercased name and id attributes.
 */
const ATS_RULES: AtsRule[] = [
  // ── File Upload ─────────────────────────────────────────────────────────────
  {
    pattern: /\bresume\b|\bcv\b|\bupload[_-]?file\b|\battachment\b/i,
    intent: 'RESUME_UPLOAD',
    canonicalField: 'contact.resume',
    confidence: 0.95,
    reasoning: 'ATS rule: field name matches resume/CV upload pattern',
  },

  // ── Identity ────────────────────────────────────────────────────────────────
  {
    pattern: /\bfirst[_-]?name\b|\bgiven[_-]?name\b/i,
    intent: 'FIRST_NAME',
    canonicalField: 'personal.firstName',
    confidence: 0.98,
    reasoning: 'ATS rule: field name is first_name / given_name',
  },
  {
    pattern: /\blast[_-]?name\b|\bfamily[_-]?name\b|\bsurname\b/i,
    intent: 'LAST_NAME',
    canonicalField: 'personal.lastName',
    confidence: 0.98,
    reasoning: 'ATS rule: field name is last_name / family_name / surname',
  },
  {
    pattern: /\b(full[_-]?name|your[_-]?name|applicant[_-]?name)\b/i,
    intent: 'PERSON_NAME',
    canonicalField: 'personal.fullName',
    confidence: 0.96,
    reasoning: 'ATS rule: field name is full_name / your_name',
  },

  // ── Contact ──────────────────────────────────────────────────────────────────
  {
    pattern: /\bemail\b|\bemail[_-]?address\b/i,
    intent: 'EMAIL',
    canonicalField: 'contact.email',
    confidence: 0.98,
    reasoning: 'ATS rule: field name contains email',
  },
  {
    pattern: /\bphone\b|\bmobile\b|\bcell\b|\btelephone\b|\bphone[_-]?number\b/i,
    intent: 'PHONE',
    canonicalField: 'contact.phone',
    confidence: 0.96,
    reasoning: 'ATS rule: field name contains phone/mobile/telephone',
  },
  {
    pattern: /\blinkedin\b|\blinkedin[_-]?profile\b|\blinkedin[_-]?url\b/i,
    intent: 'LINKEDIN',
    canonicalField: 'contact.linkedin',
    confidence: 0.97,
    reasoning: 'ATS rule: field name contains linkedin',
  },
  {
    pattern: /\bgithub\b|\bgit[_-]?hub\b|\bgithub[_-]?url\b/i,
    intent: 'GITHUB',
    canonicalField: 'contact.github',
    confidence: 0.97,
    reasoning: 'ATS rule: field name contains github',
  },
  {
    pattern: /\bportfolio\b|\bwebsite\b|\bpersonal[_-]?site\b/i,
    intent: 'PORTFOLIO',
    canonicalField: 'contact.portfolio',
    confidence: 0.90,
    reasoning: 'ATS rule: field name contains portfolio/website',
  },

  // ── Location ─────────────────────────────────────────────────────────────────
  {
    pattern: /\bcountry\b|\bcountry[_-]?code\b|\bcountry[_-]?of[_-]?residence\b/i,
    intent: 'COUNTRY',
    canonicalField: 'address.country',
    confidence: 0.96,
    reasoning: 'ATS rule: field name is country',
  },
  {
    pattern: /\bstate\b|\bprovince\b|\bregion\b/i,
    intent: 'STATE',
    canonicalField: 'address.state',
    confidence: 0.90,
    reasoning: 'ATS rule: field name is state/province/region',
  },
  {
    pattern: /\bcity\b|\bcurrent[_-]?city\b|\bcurrent[_-]?location\b|\btown\b/i,
    intent: 'CITY',
    canonicalField: 'address.currentCity',
    confidence: 0.93,
    reasoning: 'ATS rule: field name is city/current_city/current_location',
  },
  {
    pattern: /\bzip\b|\bpin[_-]?code\b|\bpostal[_-]?code\b|\bpostcode\b/i,
    intent: 'ZIP',
    canonicalField: 'address.pinCode',
    confidence: 0.94,
    reasoning: 'ATS rule: field name is zip/pin_code/postal_code',
  },

  // ── Experience & Authorization ────────────────────────────────────────────────
  {
    pattern: /\byears[_-]?of[_-]?exp\b|\bexperience[_-]?years\b|\bwork[_-]?experience\b|\btotal[_-]?experience\b/i,
    intent: 'YEARS_OF_EXPERIENCE',
    canonicalField: 'experience.years',
    confidence: 0.95,
    reasoning: 'ATS rule: field name matches years_of_experience pattern',
  },
  {
    pattern: /\bwork[_-]?auth\b|\bauthorized[_-]?to[_-]?work\b|\bvisa[_-]?status\b|\bwork[_-]?authorization\b/i,
    intent: 'WORK_AUTHORIZATION',
    canonicalField: 'workAuthorization.eligible',
    confidence: 0.95,
    reasoning: 'ATS rule: field name matches work authorization pattern',
  },
  {
    pattern: /\bsponsorship\b|\brequire[_-]?sponsorship\b|\bvisa[_-]?sponsorship\b/i,
    intent: 'WORK_AUTHORIZATION',
    canonicalField: 'visaStatus.required',
    confidence: 0.93,
    reasoning: 'ATS rule: field name matches visa sponsorship pattern',
  },

  // ── Preferences ──────────────────────────────────────────────────────────────
  {
    pattern: /\bsalary\b|\bexpected[_-]?salary\b|\bdesired[_-]?salary\b|\bctc\b|\bexpected[_-]?ctc\b/i,
    intent: 'SALARY_EXPECTATION',
    canonicalField: 'preferences.salary',
    confidence: 0.93,
    reasoning: 'ATS rule: field name contains salary/ctc',
  },
  {
    pattern: /\bnotice[_-]?period\b|\bnotice\b|\bavailability[_-]?to[_-]?join\b|\bjoin[_-]?date\b/i,
    intent: 'NOTICE_PERIOD',
    canonicalField: 'preferences.noticePeriod',
    confidence: 0.93,
    reasoning: 'ATS rule: field name matches notice_period pattern',
  },
  {
    pattern: /\breloc\b|\brelocation\b|\bwilling[_-]?to[_-]?relocate\b/i,
    intent: 'RELOCATION',
    canonicalField: 'preferences.relocation',
    confidence: 0.93,
    reasoning: 'ATS rule: field name contains relocation',
  },
  {
    pattern: /\boffice\b|\bhybrid\b|\bonsite\b|\bwork[_-]?from[_-]?office\b|\bwfo\b/i,
    intent: 'OFFICE_PREFERENCE',
    canonicalField: 'preferences.officeAttendance',
    confidence: 0.88,
    reasoning: 'ATS rule: field name matches office/hybrid/onsite pattern',
  },
  {
    pattern: /\bflexib\b|\bflexibility\b|\bshift[_-]?flex\b/i,
    intent: 'SHIFT_FLEXIBILITY',
    canonicalField: 'preferences.flexibility',
    confidence: 0.88,
    reasoning: 'ATS rule: field name matches flexibility pattern',
  },

  // ── Education ────────────────────────────────────────────────────────────────
  {
    pattern: /\bcollege\b|\buniversity\b|\binstitution\b|\bschool\b/i,
    intent: 'FREE_TEXT',
    canonicalField: 'education.college',
    confidence: 0.88,
    reasoning: 'ATS rule: field name matches college/university',
  },
  {
    pattern: /\bdegree\b|\bqualification\b|\bhighest[_-]?edu\b/i,
    intent: 'MULTIPLE_CHOICE',
    canonicalField: 'education.degree',
    confidence: 0.88,
    reasoning: 'ATS rule: field name matches degree/qualification',
  },
  {
    pattern: /\bgrad[_-]?year\b|\bgraduation[_-]?year\b|\bpass[_-]?out[_-]?year\b/i,
    intent: 'NUMBER',
    canonicalField: 'education.graduationYear',
    confidence: 0.92,
    reasoning: 'ATS rule: field name matches graduation_year',
  },

  // ── Employment ───────────────────────────────────────────────────────────────
  {
    pattern: /\bcurrent[_-]?employer\b|\bcurrent[_-]?company\b|\bcompany[_-]?name\b/i,
    intent: 'FREE_TEXT',
    canonicalField: 'employment.currentEmployer',
    confidence: 0.90,
    reasoning: 'ATS rule: field name matches current_employer/company',
  },
  {
    pattern: /\bjob[_-]?title\b|\bcurrent[_-]?title\b|\bdesignation\b|\bcurrent[_-]?role\b/i,
    intent: 'FREE_TEXT',
    canonicalField: 'employment.currentJobTitle',
    confidence: 0.90,
    reasoning: 'ATS rule: field name matches job_title/designation',
  },
];

/**
 * Run the ATS Rule Engine (Layer 1).
 *
 * @param context - The field context extracted from the DOM.
 * @returns A match if a rule fires, or null.
 */
export function runAtsRules(context: ExtractedQuestion): AtsRuleMatch | null {
  const nameAttr = (context.nameAttr ?? '').toLowerCase().trim();
  const idAttr = (context.idAttr ?? '').toLowerCase().trim();

  // Skip Google Forms opaque identifiers entirely
  if (/^entry\.\d+$/.test(nameAttr) || /^i\d+$/.test(idAttr)) return null;

  for (const rule of ATS_RULES) {
    if ((nameAttr && rule.pattern.test(nameAttr)) || (idAttr && rule.pattern.test(idAttr))) {
      return {
        intent: rule.intent,
        canonicalField: rule.canonicalField,
        confidence: rule.confidence,
        reasoning: rule.reasoning,
      };
    }
  }

  // Special case: <input type="file"> always maps to resume upload
  if (context.fieldType === 'file') {
    return {
      intent: 'RESUME_UPLOAD',
      canonicalField: 'contact.resume',
      confidence: 0.92,
      reasoning: 'ATS rule: input type="file" detected — assumed resume upload',
    };
  }

  return null;
}
