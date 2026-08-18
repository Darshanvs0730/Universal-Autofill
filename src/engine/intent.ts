/**
 * Intent Pipeline Orchestrator (The 6-Layer Engine)
 *
 * Replaces flat keyword matching with a hierarchical pipeline:
 * Layer 1: ATS Rules
 * Layer 4: Question Understanding Engine
 * Layer 3: Context / Negation Engine
 * Layer 5: Behavioral / STAR Engine
 * Layer 2: Semantic Graph (Aliases)
 * Layer 6: LLM Fallback (async stub)
 *
 * Priority: ATS Rule → Question Understanding → Context → Behavior → Semantic
 * Graph → LLM → Unknown. Question understanding outranks loose context cues so
 * that "Describe your experience with REST APIs" is understood as a REST API
 * question rather than collapsed into generic technical/free-text.
 */

import type { CanonicalField, ExtractedQuestion, FieldIntent, IntentSource } from '../shared/types';
import { runAtsRules } from './atsRules';
import { lookupSemanticNode } from './semanticGraph';
import { runContextEngine } from './contextEngine';
import { runQuestionEngine } from './questionEngine';
import { runBehaviorEngine } from './behaviorEngine';
import { PipelineObserver } from './inspector';

export interface PipelineResult {
  intent: FieldIntent;
  canonicalField: CanonicalField;
  source: IntentSource;
  confidence: number;
  reasoning: string;
}

export function classifyFieldIntent(context: ExtractedQuestion): PipelineResult {
  // Layer 1 — ATS Rule Engine
  const tAts0 = performance.now();
  const atsMatch = runAtsRules(context);
  const atsTime = performance.now() - tAts0;
  PipelineObserver.recordStage({
    stageName: 'ATS',
    timeMs: atsTime,
    matched: !!atsMatch && atsMatch.confidence > 0.85,
    confidenceBefore: 0,
    confidenceAfter: atsMatch?.confidence ?? 0,
    reason: atsMatch?.reasoning || 'No ATS pattern found.',
  });
  if (atsMatch && atsMatch.confidence >= 0.85) {
    return { ...atsMatch, source: 'ats' };
  }

  // Layer 4 — Question Understanding Engine (runs before Context so sentence-level
  // meaning outranks loose structural/context cues)
  const tQ0 = performance.now();
  const questionMatch = runQuestionEngine(context);
  const qTime = performance.now() - tQ0;
  PipelineObserver.recordStage({
    stageName: 'Question',
    timeMs: qTime,
    matched: !!questionMatch && questionMatch.confidence >= 0.85,
    confidenceBefore: 0,
    confidenceAfter: questionMatch?.confidence ?? 0,
    reason: questionMatch?.reasoning || 'Not a sentence question.',
  });
  // NOTE: >= not > — rules self-reporting 0.85/0.90 were previously rejected
  // and fell through to the loose semantic layer.
  if (questionMatch && questionMatch.confidence >= 0.85) {
    return { ...questionMatch, source: 'question' };
  }

  // Layer 3 — Context Engine (negations / sentence structure / location-vs-relocation)
  const tCtx0 = performance.now();
  const contextMatch = runContextEngine(context);
  const ctxTime = performance.now() - tCtx0;
  PipelineObserver.recordStage({
    stageName: 'Context',
    timeMs: ctxTime,
    matched: !!contextMatch && contextMatch.confidence >= 0.85,
    confidenceBefore: 0,
    confidenceAfter: contextMatch?.confidence ?? 0,
    reason: contextMatch?.reasoning || 'No context matched.',
  });
  // NOTE: >= not > — the "experience with <tech>" rule self-reports 0.85 and was
  // previously discarded by `> 0.85`, collapsing real technical questions into
  // Free Text via the semantic fallback.
  if (contextMatch && contextMatch.confidence >= 0.85) {
    return { ...contextMatch, source: 'context' };
  }

  // Layer 5 — Behavioral / STAR Engine
  const tB0 = performance.now();
  const behaviorMatch = runBehaviorEngine(context);
  const bTime = performance.now() - tB0;
  PipelineObserver.recordStage({
    stageName: 'Behavior',
    timeMs: bTime,
    matched: !!behaviorMatch && behaviorMatch.confidence >= 0.80,
    confidenceBefore: 0,
    confidenceAfter: behaviorMatch?.confidence ?? 0,
    reason: behaviorMatch?.reasoning || 'Not behavioral.',
  });
  // NOTE: >= not > — the generic STAR fallback self-reports 0.80 and was
  // previously discarded by `> 0.80`, so genuine behavioral questions were missed.
  if (behaviorMatch && behaviorMatch.confidence >= 0.80) {
    return { ...behaviorMatch, source: 'behavior' };
  }

  // Layer 2 — Semantic Engine (Fallback to alias matching if no structural rules matched)
  const tSem0 = performance.now();
  const semanticNode = lookupSemanticNode(context.questionText);
  const semTime = performance.now() - tSem0;
  
  PipelineObserver.recordStage({
    stageName: 'Semantic',
    timeMs: semTime,
    matched: !!semanticNode,
    confidenceBefore: 0,
    confidenceAfter: semanticNode ? 0.80 : 0,
    reason: semanticNode ? 'Semantic Engine: Matched via alias dictionary' : 'No semantic match found.',
  });

  if (semanticNode) {
    // Reverse map canonical fields back to intent for legacy compat in the pipeline
    const mappedIntent = mapCanonicalToIntent(semanticNode.canonicalField);
    return {
      intent: mappedIntent,
      canonicalField: semanticNode.canonicalField,
      source: 'semantic',
      confidence: 0.80, // Semantic matches without ATS/Context rules are moderate confidence
      reasoning: 'Semantic Engine: Matched via alias dictionary',
    };
  }

  // Layer 6 — LLM Fallback
  PipelineObserver.recordStage({
    stageName: 'LLM',
    timeMs: 0,
    matched: false,
    confidenceBefore: 0,
    confidenceAfter: 0,
    reason: 'Skipped - using async stub fallback.'
  });

  // Because the prediction loop is currently synchronous, we will return a 'skip' / 'fallback' state.
  // The actual LLM call will be handled async by the caller if needed.
  return {
    intent: 'FREE_TEXT',
    canonicalField: 'custom.freeText',
    source: 'fallback',
    confidence: 0.1,
    reasoning: 'Pipeline exhausted: Field is completely unknown. Eligible for LLM fallback.',
  };
}

/**
 * Maps Semantic CanonicalFields to their logical FieldIntent.
 */
function mapCanonicalToIntent(canonical: CanonicalField): FieldIntent {
  if (canonical.startsWith('personal.name') || canonical.startsWith('personal.first') || canonical.startsWith('personal.last')) return 'PERSON_NAME';
  if (canonical === 'personal.gender') return 'GENDER';
  if (canonical.startsWith('contact.email')) return 'EMAIL';
  if (canonical.startsWith('contact.phone')) return 'PHONE';
  if (canonical.startsWith('contact.linkedin')) return 'LINKEDIN';
  if (canonical.startsWith('contact.github')) return 'GITHUB';
  if (canonical.startsWith('contact.portfolio')) return 'PORTFOLIO';
  if (canonical === 'contact.resume') return 'RESUME_UPLOAD';
  if (canonical.startsWith('address.country')) return 'COUNTRY';
  if (canonical.startsWith('address.state')) return 'STATE';
  if (canonical === 'address.currentCity' || canonical === 'address.currentLocation') return 'LOCATION';
  if (canonical.startsWith('address.pinCode')) return 'ZIP';
  if (canonical === 'preferences.relocation') return 'RELOCATION';
  if (canonical === 'preferences.officeAttendance' || canonical === 'preferences.workMode') return 'OFFICE_PREFERENCE';
  if (canonical === 'preferences.flexibility') return 'SHIFT_FLEXIBILITY';
  if (canonical === 'preferences.noticePeriod') return 'NOTICE_PERIOD';
  if (canonical.startsWith('preferences.salary') || canonical.startsWith('preferences.expectedCTC') || canonical.startsWith('employment.currentCTC')) return 'SALARY_EXPECTATION';
  if (canonical === 'experience.years') return 'YEARS_OF_EXPERIENCE';
  if (canonical.startsWith('workAuthorization') || canonical.startsWith('visaStatus')) return 'WORK_AUTHORIZATION';
  if (canonical.startsWith('skill.english') || canonical.startsWith('skill.language')) return 'LANGUAGE_PROFICIENCY';
  if (canonical.startsWith('skill.restApi')) return 'API_EXPERIENCE';
  if (canonical.startsWith('skill.sql')) return 'SQL_EXPERIENCE';
  if (canonical.startsWith('skill.debug')) return 'DEBUGGING_EXPERIENCE';
  if (canonical.startsWith('skill.ai')) return 'AI_USAGE';
  if (canonical.startsWith('skill.ticketPrioritization')) return 'TECHNICAL_EXPERIENCE';
  if (canonical.startsWith('behavioral.')) return 'BEHAVIORAL_STORY';
  if (canonical.startsWith('technical.')) return 'TECHNICAL_EXPERIENCE';
  if (canonical === 'consent.generic') return 'YES_NO';
  if (canonical === 'custom.answer') return 'FREE_TEXT';
  return 'FREE_TEXT';
}
