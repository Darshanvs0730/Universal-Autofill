/**
 * Layer 5 — Behavioral Engine
 *
 * Detects STAR-format behavioral questions based on sentence openers.
 * Classifies them into sub-categories (leadership, conflict, etc.).
 */

import type { CanonicalField, ExtractedQuestion, FieldIntent } from '../shared/types';
import { normalizeSemantic } from './semanticGraph';

export interface BehaviorMatch {
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

interface BehaviorRule {
  pattern: RegExp;
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

/**
 * Each rule carries a set of weighted signal terms. A rule's match strength is
 * the sum of the weights of the terms that appear as whole words in the
 * question. The STRONGEST rule wins — not the first one listed. This prevents
 * an early generic rule ("problem") from swallowing a question that is really
 * about communication ("explained a technical problem to someone non-technical").
 */
/**
 * Each rule pattern is paired with its own weighted signal terms. A rule's match
 * strength is 1 (base pattern matched) + the sum of its OWN signal weights that
 * also match the text. The STRONGEST rule wins — not the first one listed. This
 * prevents an early generic rule ("problem") from swallowing a question that is
 * really about communication ("explained a technical problem to someone
 * non-technical").
 */
type ScoredRule = BehaviorRule & { signals?: Array<[RegExp, number]> };

const BEHAVIOR_RULES: ScoredRule[] = [
  {
    pattern: /\b(?:led|leadership|lead\s+team|led\s+team|leading|leader)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.leadership',
    confidence: 0.90,
    reasoning: 'Behavioral rule: Detected leadership theme',
    signals: [
      [/\b(?:lead|led|leadership|leader)\b/i, 3],
      [/\bteam\b/i, 2],
      [/\bmentor(?:ed|ing)?\b/i, 2],
    ],
  },
  {
    pattern: /\b(?:conflict|disagreement|disagreed|difficult\s+person|difficult\s+coworker|argue)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.conflict',
    confidence: 0.90,
    reasoning: 'Behavioral rule: Detected conflict resolution theme',
    signals: [
      [/\b(?:conflict|disagree(?:d|ment)?)\b/i, 3],
      [/\b(?:argue|argument)\b/i, 2],
      [/\b(?:difficult|challenging)\s+(?:person|coworker|situation)\b/i, 2],
    ],
  },
  {
    // Problem solving — deliberately scored with weak generic signals so that
    // a mere mention of the word "problem" loses to a stronger theme like
    // "explained ... to someone non-technical".
    pattern: /\b(?:solved|solution|solve\s+a\s+problem|troubleshoot|without\s+a\s+clear|no\s+clear\s+answer|ambiguous|stuck|obstacle|challenging\s+problem|difficult\s+problem|problem)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.problemSolving',
    confidence: 0.85,
    reasoning: 'Behavioral rule: Detected problem solving theme',
    signals: [
      [/\bproblem\s+solving\b|\bsolved?\s+a\s+(?:difficult|challenging|hard)?\s*problem\b|\bdifficult\s+problem\b|\bchallenging\s+problem\b/i, 3],
      [/\bwithout\s+a\s+clear|ambiguous|no\s+clear\s+answer/i, 3],
      [/\bsolved\b/i, 2],
      [/\bproblem\b/i, 1],
    ],
  },
  {
    pattern: /\b(?:technical\s+challenge|hardest\s+bug|difficult\s+technical|debug(?:ging)?|engineering\s+challenge)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.technicalChallenge',
    confidence: 0.90,
    reasoning: 'Behavioral rule: Detected technical challenge theme',
    signals: [
      [/\btechnical\s+challenge|hardest\s+bug|difficult\s+technical|engineering\s+challenge/i, 3],
      [/\bdebug(?:ging)?|troubleshoot|root\s+cause/i, 2],
    ],
  },
  {
    pattern: /\b(?:learn(?:ed|ing)?|new\s+skill|adapt|quickly\s+learn|had\s+to\s+learn|self.?teach)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.learning',
    confidence: 0.85,
    reasoning: 'Behavioral rule: Detected learning and adaptability theme',
    signals: [
      [/\b(?:learn(?:ed|ing)?|taught\s+yourself|self.?teach)\b/i, 3],
      [/\b(?:adapt|new\s+skill|quickly)\b/i, 2],
    ],
  },
  {
    pattern: /\b(?:above\s+and\s+beyond|ownership|initiative|proactive|took\s+ownership|owned)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.ownership',
    confidence: 0.85,
    reasoning: 'Behavioral rule: Detected ownership and initiative theme',
    signals: [
      [/\babove\s+and\s+beyond|took\s+ownership|\bownership\b/i, 3],
      [/\b(?:initiative|proactive|initiative)\b/i, 2],
      [/\bowned\b/i, 1],
    ],
  },
  {
    pattern: /\b(?:explain(?:ed|ing)?|communication|convey(?:ed)?|miscommunication|non.?technical|stakeholder|persuade|persuaded|customer.?facing)\b/i,
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.communication',
    confidence: 0.85,
    reasoning: 'Behavioral rule: Detected communication/explanation theme',
    signals: [
      [/\b(?:explain(?:ed|ing)?|convey(?:ed)?)\b/i, 3],
      [/\bnon.?technical\b/i, 2],
      [/\b(?:communicat(?:ion|ing|e)?|miscommunication|stakeholder|persuade[d]?|customer.?facing)\b/i, 2],
    ],
  },
];

function scoreBehaviorRule(rule: ScoredRule, text: string): number {
  let score = 1; // base evidence: the primary pattern matched
  if (rule.signals) {
    for (const [sig, w] of rule.signals) {
      if (sig.test(text)) score += w;
    }
  }
  return score;
}

function categorizeBehavior(text: string): BehaviorRule | null {
  let best: BehaviorRule | null = null;
  let bestScore = -Infinity;
  for (const rule of BEHAVIOR_RULES) {
    if (!rule.pattern.test(text)) continue;
    const s = scoreBehaviorRule(rule, text);
    if (s > bestScore) {
      bestScore = s;
      best = rule;
    }
  }
  return best;
}

export function runBehaviorEngine(context: ExtractedQuestion): BehaviorMatch | null {
  const fullText = normalizeSemantic(context.questionText);

  if (!fullText) return null;

  // First, check if this is even a behavioral question starter.
  // Broadened to the openers that appear across Greenhouse/Lever/Workday.
  const isBehavioral = /\b(?:tell\s+me\s+about\s+a\s+time|describe\s+a\s+time|describe\s+a\s+situation|describe\s+a\s+scenario|give\s+an\s+example\s+of|give\s+an\s+example\s+where|describe\s+an\s+instance|share\s+a\s+time|share\s+a\s+s?example|walk\s+me\s+through\s+a\s+time)\b/i.test(fullText);

  if (!isBehavioral) return null;

  // Then categorize it with the score-based classifier (strongest rule wins,
  // not the first rule that matches).
  const best = categorizeBehavior(fullText);
  if (best) {
    return {
      intent: best.intent,
      canonicalField: best.canonicalField,
      confidence: best.confidence,
      reasoning: best.reasoning,
    };
  }

  // Fallback if no specific sub-category matched
  return {
    intent: 'BEHAVIORAL_STORY',
    canonicalField: 'behavioral.general',
    confidence: 0.80,
    reasoning: 'Behavioral rule: Detected generic STAR question',
  };
}
