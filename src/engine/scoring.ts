import type { AmbiguityEntry, ConfidenceBand, ExtractedQuestion, FieldPrediction, ProfileRecord, CanonicalField } from '../shared/types';
import { PipelineObserver } from './inspector';
import { classifyFieldIntent } from './intent';
import { lookupSemanticNode, normalizeSemantic, getSemanticAliases, getSemanticOptions, semanticGraph } from './semanticGraph';

function textScore(haystack: string, needles: string[]): number {
  if (!haystack) return 0;
  let score = 0;
  for (const needle of needles) {
    const n = normalizeSemantic(needle);
    if (!n) continue;
    if (haystack === n) score += 0.65;
    else if (haystack.includes(n) && n.length > 3) score += 0.35;
  }
  return Math.min(score, 1);
}

function normalizeUrl(value: string): string {
  if (!value) return value;
  if (value.startsWith('https://') || value.startsWith('http://')) return value;
  return `https://${value}`;
}

function resolveAnswer(canonicalField: string, profile: ProfileRecord): string {
  switch (canonicalField) {
    case 'personal.fullName':
      return profile.fullName;
    case 'personal.firstName':
      return profile.firstName ?? (profile.fullName?.split(' ')[0] ?? '');
    case 'personal.lastName':
      return profile.lastName ?? (profile.fullName?.split(' ').slice(1).join(' ') ?? '');
    case 'personal.middleName':
      return profile.middleName ?? '';
    case 'personal.preferredName':
      return profile.preferredName ?? profile.firstName ?? (profile.fullName?.split(' ')[0] ?? '');
    case 'personal.title':
      return profile.title ?? '';
    case 'personal.gender':
      return profile.gender ?? '';
    case 'contact.email':
      return profile.email;
    case 'contact.phone':
      return profile.phone;
    case 'contact.phoneCountryCode': {
      const match = profile.phone?.match(/^(\+\d{1,4})/);
      return match ? match[1] : '';
    }
    case 'contact.phoneDeviceType':
      return 'Mobile';
    case 'contact.linkedin':
      return profile.linkedin ? normalizeUrl(profile.linkedin) : '';
    case 'contact.github':
      return profile.github ? normalizeUrl(profile.github) : '';
    case 'contact.portfolio':
      return profile.portfolio ? normalizeUrl(profile.portfolio) : '';
    case 'contact.link1':
      return profile.linkedin ? normalizeUrl(profile.linkedin) : '';
    case 'contact.link2':
      return profile.github ? normalizeUrl(profile.github) : '';
    case 'contact.link3':
      return profile.portfolio ? normalizeUrl(profile.portfolio) : '';
    case 'address.currentLocation':
    case 'address.currentCity':
      return profile.currentLocation ?? '';
    case 'address.country':
      return profile.country ?? '';
    case 'address.line1':
      return profile.addressLine1 ?? '';
    case 'address.line2':
      return profile.addressLine2 ?? '';
    case 'address.line3':
      return profile.addressLine3 ?? '';
    case 'address.pinCode':
      return profile.pinCode ?? '';
    case 'address.state':
      return profile.state ?? '';
    case 'preferences.salary':
      return profile.salaryExpectation ?? '';
    case 'preferences.noticePeriod':
      return profile.noticePeriod ?? '';
    case 'preferences.workMode':
      return profile.workMode ?? '';
    case 'experience.years':
      if (profile.experienceLevel?.toLowerCase() === 'fresher') return '0';
      return profile.yearsOfExperience ?? '';
    case 'education.college':
      return profile.college ?? profile.educationHistory?.[0]?.college ?? '';
    case 'education.degree':
      return profile.degree ?? profile.educationHistory?.[0]?.degree ?? '';
    case 'education.graduationYear':
      return profile.graduationYear ?? profile.educationHistory?.[0]?.graduationYear ?? '';
    case 'contact.resume':
      return profile.resumeUrl ?? '';
    case 'workAuthorization.eligible':
      return profile.workAuthorization ?? 'Yes';
    case 'visaStatus.required':
      return profile.visaStatus ?? 'No';
    case 'employment.currentEmployer':
      return profile.currentEmployer ?? profile.employmentHistory?.[0]?.employer ?? '';
    case 'employment.currentJobTitle':
      return profile.currentJobTitle ?? profile.employmentHistory?.[0]?.jobTitle ?? '';
    case 'employment.currentCTC':
      return profile.currentCTC ?? '';
    case 'preferences.expectedCTC':
      return profile.expectedCTC ?? '';
    case 'employment.reasonForLeaving':
      return profile.reasonForLeaving ?? '';
    case 'employment.referralSource':
      return profile.referralSource ?? '';
    case 'employment.referralName':
      return profile.referralName ?? '';
    case 'contact.twitter':
      return profile.twitter ? normalizeUrl(profile.twitter) : '';
    case 'contact.stackoverflow':
      return profile.stackoverflow ? normalizeUrl(profile.stackoverflow) : '';
    case 'contact.behance':
      return profile.behance ? normalizeUrl(profile.behance) : '';
    case 'education.10thMarks':
      return profile.tenthMarks ?? '';
    case 'education.12thMarks':
      return profile.twelfthMarks ?? '';
    case 'education.qualification':
      return profile.highestQualification ?? profile.degree ?? profile.educationHistory?.[0]?.degree ?? '';
    case 'education.gpa':
      return profile.gpa ?? profile.educationHistory?.[0]?.gpa ?? '';
    case 'education.percentage':
      return profile.educationHistory?.[0]?.percentage ?? profile.gpa ?? profile.educationHistory?.[0]?.gpa ?? '';
    case 'education.fieldOfStudy':
      return profile.fieldOfStudy ?? profile.educationHistory?.[0]?.fieldOfStudy ?? profile.degree ?? profile.educationHistory?.[0]?.degree ?? '';
    case 'consent.backgroundCheck':
      return 'review'; // Never auto-answered — always requires user action
    case 'consent.drugTest':
      return 'review';
    case 'custom.freeText':
      return profile.customAnswers?.['default'] ?? '';
    case 'consent.generic':
      return 'true';
    case 'consent.communications':
      return profile.communicationConsent !== false ? 'true' : 'false';
    case 'diversity.ethnicity':
      if (profile.country?.toLowerCase() === 'india') return 'Asian';
      return profile.ethnicity ?? '';
    case 'diversity.veteran':
      if (profile.experienceLevel?.toLowerCase() === 'fresher') return 'No';
      return profile.veteranStatus ?? '';
    case 'diversity.disability':
      return profile.disabilityStatus ?? '';
    case 'custom.answer':
      return profile.customAnswers?.['default'] ?? '';
    case 'experience.previousEmployee':
    case 'employment.previousEmployer': {
      const isFresher = profile.experienceLevel?.toLowerCase().includes('fresh') ||
                        profile.yearsOfExperience === '0';
      return isFresher ? 'No' : '';
    }
    case 'personal.ssn':
      return profile.ssn ?? '';
    case 'preferences.flexibility':
      return 'Yes';
    case 'preferences.relocation':
      return 'Yes';
    case 'preferences.officeAttendance':
      return 'Yes';
    case 'skill.restApi':
      return profile.technicalAnswers?.['restApi'] ?? profile.technicalAnswers?.['general'] ?? '';
    case 'skill.httpStatus':
      return profile.technicalAnswers?.['httpStatus'] ?? profile.technicalAnswers?.['general'] ?? '';
    case 'skill.aiUsage':
      return profile.technicalAnswers?.['aiUsage'] ?? profile.technicalAnswers?.['general'] ?? '';
    case 'skill.sqlExperience':
      return profile.technicalAnswers?.['sqlExperience'] ?? profile.technicalAnswers?.['general'] ?? '';
    case 'skill.debuggingExperience':
      return profile.technicalAnswers?.['debuggingExperience'] ?? profile.technicalAnswers?.['general'] ?? '';
    case 'skill.englishCommunication':
      return 'Fluent';
    case 'skill.languageProficiency':
      return 'English (Fluent)';
    case 'skill.ticketPrioritization':
      return profile.technicalAnswers?.['ticketPrioritization'] ?? profile.technicalAnswers?.['general'] ?? '';
    case 'technical.general':
      return profile.technicalAnswers?.['general'] ?? '';
    case 'behavioral.general':
      return profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.leadership':
      return profile.behavioralAnswers?.['leadership'] ?? profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.conflict':
      return profile.behavioralAnswers?.['conflict'] ?? profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.problemSolving':
      return profile.behavioralAnswers?.['problemSolving'] ?? profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.technicalChallenge':
      return profile.behavioralAnswers?.['technicalChallenge'] ?? profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.learning':
      return profile.behavioralAnswers?.['learning'] ?? profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.ownership':
      return profile.behavioralAnswers?.['ownership'] ?? profile.behavioralAnswers?.['general'] ?? '';
    case 'behavioral.communication':
      return profile.behavioralAnswers?.['communication'] ?? profile.behavioralAnswers?.['general'] ?? '';
    default:
      return '';
  }
}

function inferCanonical(context: ExtractedQuestion) {
  const validNameAttr = context.nameAttr && !/^entry\.\d+$/.test(context.nameAttr) ? context.nameAttr : undefined;
  const validIdAttr = context.idAttr && !/^i\d+$/.test(context.idAttr) ? context.idAttr : undefined;
  
  const text = [context.questionText, validNameAttr, validIdAttr].filter(Boolean).join(' ');
  const node = lookupSemanticNode(text, context.questionText, undefined);
  return node?.canonicalField ?? null;
}

function resolveCandidateCanonical(context: ExtractedQuestion) {
  return inferCanonical(context) ?? null;
}

function hasAnswer(canonicalField: string, profile: ProfileRecord) {
  const answer = resolveAnswer(canonicalField, profile);
  // consent.generic, employment.previousEmployer, custom.freeText always have answers
  if (canonicalField === 'consent.generic' || canonicalField === 'employment.previousEmployer' || canonicalField === 'custom.freeText') return true;
  return Boolean(answer);
}

export function predictField(context: ExtractedQuestion, profile: ProfileRecord): FieldPrediction | null {
  const t0 = performance.now();
  const validNameAttr = context.nameAttr && !/^entry\.\d+$/.test(context.nameAttr) ? context.nameAttr : undefined;
  const validIdAttr = context.idAttr && !/^i\d+$/.test(context.idAttr) ? context.idAttr : undefined;

  const combined = normalizeSemantic([context.questionText, validNameAttr, validIdAttr].filter(Boolean).join(' '));
  if (!combined) return null;

  // Run the 6-Layer Intent Classification Pipeline
  const pipelineResult = classifyFieldIntent(context);
  const { intent, canonicalField, source, confidence: pipelineConfidence, reasoning } = pipelineResult;

  if (!canonicalField) return null;

  const aliases = getSemanticAliases(canonicalField as any);
  // Add the canonical field itself to aliases so exact matches (like "personal.firstName") also boost
  const needles = Array.from(new Set([canonicalField, ...aliases]));
  
  if (canonicalField === 'personal.fullName') {
    needles.push('name');
  }

  const ruleBoost = textScore(normalizeSemantic(context.fieldType ?? ''), ['input', 'textarea', 'select']) > 0 ? 0.12 : 0;
  
  const questionScore = textScore(normalizeSemantic(context.questionText), needles);
  const nameScore = textScore(normalizeSemantic(validNameAttr ?? ''), needles);
  const idScore = textScore(normalizeSemantic(validIdAttr ?? ''), needles);

  // Group all alias-based scores into a single aliasBoost by taking the MAX instead of SUM
  // This stops the "echo chamber" of the same signal counting multiple times
  const aliasBoost = Math.max(
    questionScore * 0.8,
    nameScore * 0.7,
    idScore * 0.7
  );
  
  const isExactAliasMatch = needles.some((n) => {
    const needle = normalizeSemantic(n);
    if (!needle || needle.length < 2) return false;
    const qNorm = normalizeSemantic(context.questionText);
    const nameNorm = normalizeSemantic(validNameAttr ?? '');
    const idNorm = normalizeSemantic(validIdAttr ?? '');
    
    if (qNorm === needle || nameNorm === needle || idNorm === needle) return true;
    return false;
  });

  const expectedOptions = getSemanticOptions(canonicalField as any);
  const optionBoost = (Array.isArray(context.options) && expectedOptions?.length) 
    ? textScore(context.options.map((option) => normalizeSemantic(option)).join(' '), expectedOptions) * 0.12 
    : 0;
  const yesNoBoost = context.options?.some((option) => /^(yes|no|true|false)$/i.test(option.trim())) ? 0.08 : 0;
  const enumBoost = optionBoost + yesNoBoost;

  // If the pipeline matched a high-confidence rule (ATS, Context, Question, Behavior), 
  // start with its confidence. Otherwise, compute purely off semantics.
  let confidence = source === 'semantic' 
    ? 0.45 + ruleBoost + aliasBoost + enumBoost + 0.18
    : pipelineConfidence + enumBoost + ruleBoost;

  // Phase 2 Step 3 (Redux): Circular Confidence Fix
  // If the semantic guesser identified the field, but it was NOT an exact match
  // (e.g. "Spouse First Name" matching "First Name"), we strictly cap it to the review band
  // UNLESS a highly-specific independent signal like optionBoost is present.
  // NOTE: yesNoBoost is intentionally excluded from the cap-bypass condition. Yes/no presence
  // is a generic signal (many fields have yes/no options) and should NOT override the review
  // cap — only actual expected-option overlap (optionBoost) qualifies.
  if (source === 'semantic' && !isExactAliasMatch && optionBoost === 0) {
    confidence = Math.min(confidence, 0.80); // Strict cap to review band
  }

  confidence = Math.min(confidence, 0.99);

  if (context.options?.length && canonicalField === 'custom.answer') {
    confidence = Math.max(confidence - 0.06, 0.01);
  }

  if (context.options?.length && canonicalField !== 'custom.answer') {
    confidence = Math.min(confidence + 0.03, 0.99);
  }

  if (!context.options?.length && canonicalField === 'custom.answer') {
    confidence = Math.min(confidence + 0.08, 0.99);
  }

  // Consent fields are always high confidence
  if (canonicalField === 'consent.generic' || canonicalField === 'consent.communications') {
    confidence = 0.95;
  }

  // Yes/No screening questions get a boost when options exist
  if (canonicalField === 'preferences.flexibility' || canonicalField === 'preferences.relocation' || canonicalField === 'preferences.officeAttendance') {
    if (context.options?.some(o => /^(yes|true)$/i.test(o.trim()))) {
      confidence = Math.max(confidence, 0.88);
    }
  }

  // employment.previousEmployer gets a fixed "No" always
  if (canonicalField === 'employment.previousEmployer') {
    confidence = 0.90;
  }

  if (confidence < 0.50) return null;
  if (!hasAnswer(canonicalField, profile)) return null;

  let runnerUpField: string | null = null;
  let runnerUpScore = 0;
  const candidates: import('../shared/inspectorTypes').CandidateReport[] = [];
  for (const node of semanticGraph) {
    if (node.canonicalField === canonicalField) continue;
    const nodeAliases = getSemanticAliases(node.canonicalField as any);
    const nodeNeedles = Array.from(new Set([node.canonicalField, ...nodeAliases]));
    const nodeScore = textScore(normalizeSemantic(context.questionText), nodeNeedles) * 0.8;
    if (nodeScore > 0) {
      candidates.push({ canonicalField: node.canonicalField, score: nodeScore, rejected: true });
    }
    if (nodeScore > runnerUpScore) {
      runnerUpScore = nodeScore;
      runnerUpField = node.canonicalField;
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  PipelineObserver.recordCandidates(candidates.slice(0, 10));

  const delta = confidence - (0.45 + runnerUpScore);
  const ambiguity: AmbiguityEntry | undefined =
    runnerUpField !== null && delta < 0.15
      ? { fieldId: '', label: context.questionText, winner: canonicalField, winnerScore: confidence, runnerUp: runnerUpField, runnerUpScore: 0.45 + runnerUpScore, delta }
      : undefined;

  // We don't recordFinal here because we don't know the Fill decision yet. We just record Confidence stage.
  PipelineObserver.recordStage({
    stageName: 'Confidence',
    timeMs: performance.now() - t0,
    matched: true,
    confidenceBefore: pipelineConfidence,
    confidenceAfter: confidence,
    reason: `Base: ${pipelineConfidence}, OptionBoost: ${optionBoost}, YesNoBoost: ${yesNoBoost}, RuleBoost: ${ruleBoost}, AliasBoost: ${aliasBoost}`
  });

  return {
    canonicalField,
    confidence,
    recommendedAnswer: resolveAnswer(canonicalField, profile),
    reasoning,
    source,
    intent,
    intentSource: source,
    originalQuestion: context.questionText,
    ambiguity,
  } as FieldPrediction & { ambiguity?: AmbiguityEntry };
}

export function getConfidenceBand(confidence: number, canonicalField?: CanonicalField): ConfidenceBand {
  // Hard rule: sensitive fields NEVER auto-fill, force them to review band
  if (
    canonicalField === 'diversity.ethnicity' ||
    canonicalField === 'diversity.veteran' ||
    canonicalField === 'diversity.disability' ||
    canonicalField === 'consent.backgroundCheck' ||
    canonicalField === 'consent.drugTest' ||
    canonicalField === 'consent.generic' ||
    canonicalField === 'preferences.salary' ||
    canonicalField === 'employment.currentCTC' ||
    canonicalField === 'preferences.expectedCTC' ||
    canonicalField === 'personal.ssn'
  ) {
    return 'review';
  }

  if (confidence >= 0.85) return 'auto';
  if (confidence >= 0.55) return 'review';
  return 'skip';
}
