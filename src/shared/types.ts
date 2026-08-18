export type CanonicalField =
  | 'personal.fullName'
  | 'personal.firstName'
  | 'personal.lastName'
  | 'personal.middleName'
  | 'personal.preferredName'
  | 'personal.title'
  | 'personal.gender'
  | 'contact.email'
  | 'contact.phone'
  | 'contact.phoneCountryCode'
  | 'contact.phoneDeviceType'
  | 'contact.linkedin'
  | 'contact.github'
  | 'contact.portfolio'
  | 'contact.link1'
  | 'contact.link2'
  | 'contact.link3'
  | 'address.currentLocation'
  | 'address.currentCity'
  | 'address.country'
  | 'address.line1'
  | 'address.line2'
  | 'address.line3'
  | 'address.pinCode'
  | 'address.state'
  | 'preferences.salary'
  | 'preferences.noticePeriod'
  | 'preferences.workMode'
  | 'experience.years'
  | 'experience.generic' // DEPRECATED: merged into experience.years, kept for saved session compat
  | 'education.college'
  | 'education.degree'
  | 'education.graduationYear'
  | 'contact.resume'
  | 'workAuthorization.eligible'
  | 'visaStatus.required'
  | 'employment.previousEmployer'
  | 'consent.generic'
  | 'custom.answer'
  | 'diversity.ethnicity'
  | 'diversity.veteran'
  | 'diversity.disability'
  | 'employment.currentEmployer'
  | 'employment.currentJobTitle'
  | 'employment.currentCTC'
  | 'preferences.expectedCTC'
  | 'custom.freeText'
  | 'consent.backgroundCheck'
  | 'consent.drugTest'
  | 'consent.communications'
  // A1 backlog fields
  | 'education.gpa'
  | 'education.fieldOfStudy'
  | 'employment.reasonForLeaving'
  | 'employment.referralSource'
  | 'employment.referralName'
  | 'contact.twitter'
  | 'contact.stackoverflow'
  | 'contact.behance'
  | 'experience.previousEmployee'
  | 'personal.ssn'
  | 'education.10thMarks'
  | 'education.12thMarks'
  | 'education.qualification'
  | 'education.percentage'
  | 'preferences.flexibility'
  | 'preferences.relocation'
  | 'preferences.officeAttendance'
  // Technical skill fields (Layer 4 / 5)
  | 'skill.restApi'
  | 'skill.httpStatus'
  | 'skill.aiUsage'
  | 'skill.sqlExperience'
  | 'skill.debuggingExperience'
  | 'skill.englishCommunication'
  | 'skill.languageProficiency'
  | 'skill.ticketPrioritization'
  // Behavioral / STAR answer fields (Layer 5)
  | 'behavioral.general'
  | 'behavioral.leadership'
  | 'behavioral.conflict'
  | 'behavioral.problemSolving'
  | 'behavioral.technicalChallenge'
  | 'behavioral.learning'
  | 'behavioral.ownership'
  | 'behavioral.communication'
  // Generic technical experience
  | 'technical.general';

export type ConfidenceBand = 'auto' | 'review' | 'skip';

/**
 * The intent of a detected form field — determined by the 6-layer classification pipeline.
 * Values follow the SCREAMING_SNAKE_CASE convention to distinguish them from canonical fields.
 */
export type FieldIntent =
  // Identity
  | 'PERSON_NAME' | 'FIRST_NAME' | 'LAST_NAME' | 'TITLE' | 'GENDER'
  // Contact
  | 'EMAIL' | 'PHONE' | 'LINKEDIN' | 'GITHUB' | 'PORTFOLIO' | 'RESUME_UPLOAD'
  // Location
  | 'LOCATION' | 'COUNTRY' | 'STATE' | 'CITY' | 'ZIP'
  // Preferences
  | 'RELOCATION' | 'OFFICE_PREFERENCE' | 'SHIFT_FLEXIBILITY'
  | 'NOTICE_PERIOD' | 'SALARY_EXPECTATION'
  // Experience & Authorization
  | 'YEARS_OF_EXPERIENCE' | 'WORK_AUTHORIZATION' | 'LANGUAGE_PROFICIENCY'
  // Technical Skills
  | 'TECHNICAL_EXPERIENCE' | 'API_EXPERIENCE' | 'SQL_EXPERIENCE'
  | 'DEBUGGING_EXPERIENCE' | 'AI_USAGE'
  // Open-ended / Behavioral
  | 'BEHAVIORAL_STORY' | 'COMMUNICATION'
  // Structural
  | 'YES_NO' | 'MULTIPLE_CHOICE' | 'DATE' | 'NUMBER' | 'FREE_TEXT';

/** Source layer that produced the intent classification */
export type IntentSource = 'ats' | 'semantic' | 'context' | 'question' | 'behavior' | 'llm' | 'fallback';

export interface EmploymentEntry {
  employer: string;
  jobTitle: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
}

export interface EducationEntry {
  college: string;
  degree: string;
  fieldOfStudy?: string;
  graduationYear?: string;
  gpa?: string;
  percentage?: string;
  startDate?: string;
  endDate?: string;
}

export interface ProfileRecord {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  middleName?: string;
  preferredName?: string;
  title?: string;
  gender?: string;
  email: string;
  phone: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
  currentLocation?: string;
  country?: string;
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  pinCode?: string;
  state?: string;
  salaryExpectation?: string;
  noticePeriod?: string;
  workMode?: string;
  experienceLevel?: string;
  yearsOfExperience?: string;
  college?: string;
  degree?: string;
  graduationYear?: string;
  gpa?: string;
  fieldOfStudy?: string;
  resumeUrl?: string;
  workAuthorization?: string;
  visaStatus?: string;
  currentEmployer?: string;
  currentJobTitle?: string;
  reasonForLeaving?: string;
  referralSource?: string;
  referralName?: string;
  twitter?: string;
  stackoverflow?: string;
  behance?: string;
  currentCTC?: string;
  expectedCTC?: string;
  backgroundCheckConsent?: boolean;
  drugTestConsent?: boolean;
  communicationConsent?: boolean;
  customAnswers: Record<string, string>;
  ethnicity?: string;
  veteranStatus?: string;
  disabilityStatus?: string;
  employmentHistory?: EmploymentEntry[];
  educationHistory?: EducationEntry[];
  tenthMarks?: string;
  twelfthMarks?: string;
  highestQualification?: string;
  ssn?: string;
  /** Pre-written STAR behavioral answers by category key (e.g. 'leadership', 'conflict') */
  behavioralAnswers?: Record<string, string>;
  /** Pre-written technical skill summaries by key (e.g. 'restApi', 'aiUsage') */
  technicalAnswers?: Record<string, string>;
}

/**
 * Machine credentials that must NEVER be exported, copied, imported, or otherwise
 * propagated as part of profile data. Centralized so every serialization path
 * (export, import, storage merge, postMessage) strips the same set.
 * NOTE: user-owned PII (ssn, etc.) intentionally remains — profile export is a
 * deliberate user action with their own data; machine credentials are not.
 */
export const PROFILE_SECRET_FIELDS = [
  'nvidiaApiKey',
] as const;

/** Returns a copy of the profile with all secret fields removed (export-safe). */
export function scrubProfileSecrets<T extends Record<string, any>>(profile: T): Record<string, any> {
  const scrubbed: Record<string, any> = { ...profile };
  for (const key of PROFILE_SECRET_FIELDS) {
    delete scrubbed[key];
  }
  return scrubbed;
}

export function validateProfileRecord(obj: any): ProfileRecord | null {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;

  const validProfile = { ...obj } as any;

  // SECURITY: LLM/API keys must never re-enter a validated profile from any inbound
  // payload (postMessage bridge, file import, cross-profile copy). They are not part of
  // ProfileRecord and live under a dedicated storage key; drop them outright.
  if ('nvidiaApiKey' in validProfile) delete validProfile.nvidiaApiKey;

  // Enforce string type for common string fields
  const stringFields = [
    'id', 'fullName', 'firstName', 'lastName', 'middleName', 'preferredName', 'title', 'gender',
    'email', 'phone', 'linkedin', 'github', 'portfolio', 'currentLocation', 'country',
    'addressLine1', 'addressLine2', 'addressLine3', 'pinCode', 'state', 'salaryExpectation',
    'noticePeriod', 'workMode', 'experienceLevel', 'yearsOfExperience', 'college', 'degree',
    'graduationYear', 'gpa', 'fieldOfStudy', 'resumeUrl', 'workAuthorization', 'visaStatus',
    'currentEmployer', 'currentJobTitle', 'reasonForLeaving', 'referralSource', 'referralName',
    'twitter', 'stackoverflow', 'behance', 'currentCTC', 'expectedCTC', 'ethnicity',
    'veteranStatus', 'disabilityStatus', 'tenthMarks', 'twelfthMarks', 'highestQualification', 'ssn'
  ];

  for (const field of stringFields) {
    if (validProfile[field] !== undefined && typeof validProfile[field] !== 'string') {
      console.warn(`[validateProfileRecord] Dropped invalid field '${field}' (expected string, got ${typeof validProfile[field]})`);
      delete validProfile[field];
    }
  }

  return validProfile as ProfileRecord;
}

export interface ExtractedQuestion {
  questionText: string;
  confidence: number;
  source: string;
  distance: number;
  // DOM context metadata fallback for validation
  nameAttr?: string;
  idAttr?: string;
  fieldType?: string;
  options?: string[];
}

export type ExecutionStrategy = 
  | 'native-select' 
  | 'native-text'
  | 'native-checkable'
  | 'combobox'
  | 'listbox'
  | 'react-select'
  | 'headless-ui'
  | 'custom-div-dropdown';

export interface FieldPrediction {
  canonicalField: CanonicalField;
  confidence: number;
  recommendedAnswer: string;
  reasoning: string;
  source: 'rules' | 'semantic' | 'context' | 'learning' | 'ai';
  /** The detected intent (from the 6-layer pipeline) */
  intent?: FieldIntent;
  /** Which layer of the pipeline produced the intent */
  intentSource?: IntentSource;
  /** Original question text as scraped from the DOM */
  originalQuestion?: string;
}

export type FieldExecutionState =
  | 'DETECTED'
  | 'PLANNING'
  | 'READY'
  | 'ATTEMPTING'
  | 'FILLED'
  | 'VERIFYING'
  | 'VERIFIED_SUCCESS'
  | 'NEEDS_REVIEW'
  | 'FAILED'
  | 'SKIPPED';

export type FailureReason =
  | 'ELEMENT_REMOVED'
  | 'FIELD_DISABLED'
  | 'FIELD_HIDDEN'
  | 'OPTION_NOT_FOUND'
  | 'VERIFY_TIMEOUT'
  | 'DOM_CHANGED'
  | 'UPLOAD_CANCELLED'
  | 'UPLOAD_BLOCKED'
  | 'UNKNOWN_WIDGET'
  | 'LOW_CONFIDENCE'
  | 'NO_PROFILE_VALUE'
  | 'USER_ABORTED'
  | 'INACCESSIBLE'
  | 'UNSUPPORTED'
  | 'EXCEPTION';

export interface AutofillFieldResult {
  fieldId: string;
  prediction: FieldPrediction | null;
  band: ConfidenceBand;
  outcome: FieldExecutionState;
  diagnosticReason?: FailureReason | string;
}

export interface PlannedFill {
  fieldId: string;
  label: string;
  prediction: FieldPrediction | null;
  value: string | string[] | boolean;
  band: ConfidenceBand;
  isUserEdited: boolean;
  
  // Execution tracking
  status: FieldExecutionState;
  outcome?: FieldExecutionState; // Deprecated, keeping for temporary backward compat
  actualDOMValue?: string;
  expectedValue?: string;
  rawDOMValue?: string;
  normalizedDOMValue?: string;
  
  executionStrategy?: ExecutionStrategy;
  diagnosticReason?: FailureReason | string;
  subreason?: string;
  attemptNumber?: number;
  adapterName?: string;
}

export interface AmbiguityEntry {
  fieldId: string;
  label: string;
  winner: string;
  winnerScore: number;
  runnerUp: string;
  runnerUpScore: number;
  delta: number;
}

export interface AutofillSession {
  sessionId: string;
  url: string;
  createdAt: number;
  results: AutofillFieldResult[];
  disambiguationLog?: AmbiguityEntry[];
}

export interface StorageEnvelope<T> {
  version: number;
  updatedAt: number;
  value: T;
}
