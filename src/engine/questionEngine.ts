/**
 * Layer 4 — Question Understanding Engine
 *
 * Full-sentence pattern matching for questions that can't be matched by keywords alone.
 * Evaluates the actual meaning of complete sentences.
 */

import type { CanonicalField, ExtractedQuestion, FieldIntent } from '../shared/types';
import { normalizeSemantic } from './semanticGraph';

export interface QuestionMatch {
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

interface QuestionRule {
  pattern: RegExp;
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

const QUESTION_RULES: QuestionRule[] = [
  {
    pattern: /\b(?:how\s+do\s+you|describe\s+your\s+experience).*?\b(?:ai|artificial\s+intelligence|llm|chatgpt|machine\s+learning)\b/i,
    intent: 'AI_USAGE',
    canonicalField: 'skill.aiUsage',
    confidence: 0.90,
    reasoning: 'Question rule: Asked about AI/ML usage or experience',
  },
  {
    // Broadened: real forms ask "Rate your familiarity with REST APIs",
    // "How comfortable are you working with REST APIs", etc. — not only
    // "describe/what is your ... api".
    pattern: /\b(?:rest|restful)\b.*?\b(?:api|apis|service|services)\b|\b(?:api|apis|rest|restful)\b.*?\b(?:experience|familiarity|familiar|proficien|comfortable|work(?:ing)?\s+with|development)\b|\b(?:rate|describe|what\s+is|how\s+(?:comfortable|familiar|experienced))\b.*?\b(?:api|apis|rest|restful)\b/i,
    intent: 'API_EXPERIENCE',
    canonicalField: 'skill.restApi',
    confidence: 0.90,
    reasoning: 'Question rule: Asked about REST API experience',
  },
  {
    // Broadened: covers "How comfortable are you with customer-facing English",
    // "Rate your English communication skills", "English proficiency".
    pattern: /customer[-\s]?facing.*\benglish\b|\benglish\b.*?(?:communication|proficien|fluency|fluent|comfortable)|(?:rate|describe|what\s+is|how\s+(?:comfortable|proficien\w*|fluent|good))\b.*?\benglish\b/i,
    intent: 'LANGUAGE_PROFICIENCY',
    canonicalField: 'skill.englishCommunication',
    confidence: 0.90,
    reasoning: 'Question rule: Asked about English communication skills',
  },
  {
    pattern: /\b(?:what|which).*?\b(?:http\s+status|status\s+codes?)\b/i,
    intent: 'TECHNICAL_EXPERIENCE',
    canonicalField: 'skill.httpStatus',
    confidence: 0.90,
    reasoning: 'Question rule: Asked about HTTP status codes',
  },
  {
    pattern: /\b(?:describe|what\s+is)\s+your.*?\b(?:sql|database|db)\b/i,
    intent: 'SQL_EXPERIENCE',
    canonicalField: 'skill.sqlExperience',
    confidence: 0.90,
    reasoning: 'Question rule: Asked about SQL/Database experience',
  },
  {
    pattern: /\b(?:how\s+do\s+you|describe\s+how\s+you).*?\b(?:debug|troubleshoot|fix)\b/i,
    intent: 'DEBUGGING_EXPERIENCE',
    canonicalField: 'skill.debuggingExperience',
    confidence: 0.90,
    reasoning: 'Question rule: Asked about debugging or troubleshooting approach',
  },
  {
    // NEW: ticket/incident/queue prioritization is a distinct technical skill
    // question — previously collapsed into Free Text.
    pattern: /\bprioriti[sz]e(?:s|d)?\b.*?\b(?:ticket|tickets|queue|queues|incident|incidents|support|task|tasks)\b|\b(?:ticket|tickets|queue|incident|support\s+queue)s?\b.*?\bprioriti[sz]e|\b(?:10\s+open\s+tickets|open\s+tickets|p0|p1|support\s+queue)\b/i,
    intent: 'TECHNICAL_EXPERIENCE',
    canonicalField: 'skill.ticketPrioritization',
    confidence: 0.90,
    reasoning: 'Question rule: Asked how tickets/incidents are prioritized',
  },
  {
    pattern: /\b(?:do\s+you|are\s+you).*?\b(?:require|need).*?\b(?:sponsorship|visa)\b/i,
    intent: 'WORK_AUTHORIZATION',
    canonicalField: 'visaStatus.required',
    confidence: 0.92,
    reasoning: 'Question rule: Asked if the applicant requires visa sponsorship',
  }
];

export function runQuestionEngine(context: ExtractedQuestion): QuestionMatch | null {
  const fullText = normalizeSemantic(context.questionText);

  if (!fullText) return null;

  for (const rule of QUESTION_RULES) {
    if (rule.pattern.test(fullText)) {
      return {
        intent: rule.intent,
        canonicalField: rule.canonicalField,
        confidence: rule.confidence,
        reasoning: rule.reasoning,
      };
    }
  }

  return null;
}
