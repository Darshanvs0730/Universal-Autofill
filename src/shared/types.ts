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
  | 'education.percentage';

export type ConfidenceBand = 'auto' | 'review' | 'skip';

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
}

export interface FieldContext {
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  nearbyText?: string;
  sectionHeading?: string;
  nameAttr?: string;
  idAttr?: string;
  fieldType?: string;
  options?: string[];
  hasAutocomplete?: boolean;
}

export interface FieldPrediction {
  canonicalField: CanonicalField;
  confidence: number;
  recommendedAnswer: string;
  reasoning: string;
  source: 'rules' | 'semantic' | 'context' | 'learning' | 'ai';
}

export type FillOutcome =
  | 'discovered'
  | 'planned'
  | 'skipped'
  | 'attempted'
  | 'applied_unverified'
  | 'verified'
  | 'verification_failed'
  | 'unsupported'
  | 'inaccessible'
  | 'user_edited';

export interface AutofillFieldResult {
  fieldId: string;
  prediction: FieldPrediction | null;
  band: ConfidenceBand;
  outcome: FillOutcome;
  diagnosticReason?: string;
}

export interface PlannedFill {
  fieldId: string;
  label: string;
  prediction: FieldPrediction | null;
  value: string | string[] | boolean;
  band: ConfidenceBand;
  isUserEdited: boolean;
  outcome?: FillOutcome;
  diagnosticReason?: string;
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
