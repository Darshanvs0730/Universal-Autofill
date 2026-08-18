/**
 * Layer 3 — Context & Negation Engine
 *
 * Prevents naive keyword matching by checking sentence structure and negations.
 * Example: "Would you relocate?" -> RELOCATION, not LOCATION.
 */

import type { CanonicalField, ExtractedQuestion, FieldIntent } from '../shared/types';
import { normalizeSemantic } from './semanticGraph';

export interface ContextMatch {
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

interface ContextRule {
  pattern: RegExp;
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
  /** If this pattern matches, the rule is rejected (even if the main pattern matched). */
  exclude?: RegExp;
}

const CONTEXT_RULES: ContextRule[] = [
  // ── Relocation vs Location ──
  {
    pattern: /\b(?:would|are|are\s+you|willing\s+to|open\s+to|can\s+you)\s+(?:you\s+)?(?:relocate|move)\b/i,
    intent: 'RELOCATION',
    canonicalField: 'preferences.relocation',
    confidence: 0.95,
    reasoning: 'Context rule: Detected question format asking about relocation',
  },
  // ── Office attendance ("willing to work from the Bangalore office?", "come to office") ──
  // Must run BEFORE the generic "experience with" rule so office-location questions
  // are never treated as technical-experience free text. Handles both the
  // "work from office" and "work from <City> office" phrasings.
  {
    pattern: /\bwork(?:ing)?\s+(?:from|at|in)\s+(?:the\s+)?(?:\w+\s+){0,2}(?:the\s+)?office\b|(?:come|go)\s+to\s+(?:the\s+)?(?:\w+\s+){0,2}office\b/i,
    intent: 'OFFICE_PREFERENCE',
    canonicalField: 'preferences.officeAttendance',
    confidence: 0.95,
    reasoning: 'Context rule: Detected question about working from an office location',
  },
  // ── Shift flexibility ("Are you willing to work in shifts?", "Are you flexible with shifts?") ──
  {
    pattern: /\b(?:willing\s+to|able\s+to|comfortable|okay\s+to|open\s+to)?\s*work(?:ing)?\s+in\s+shifts\b|\bflexib\w*\s+with\s+(?:your\s+)?(?:working\s+)?(?:hours|schedule|timing)\b|\bshift\s+flexib/i,
    intent: 'SHIFT_FLEXIBILITY',
    canonicalField: 'preferences.flexibility',
    confidence: 0.92,
    reasoning: 'Context rule: Detected question about shift work / schedule flexibility',
  },
  {
    pattern: /\b(?:do\s+you|are\s+you)\s+currently\s+(?:live|reside|located)\b/i,
    intent: 'LOCATION',
    canonicalField: 'address.currentLocation',
    confidence: 0.95,
    reasoning: 'Context rule: Detected question format asking about current location',
  },

  // ── Work Authorization vs Location ──
  {
    pattern: /\b(?:authorized|eligible|right)\s+to\s+work\s+in\b/i,
    intent: 'WORK_AUTHORIZATION',
    canonicalField: 'workAuthorization.eligible',
    confidence: 0.95,
    reasoning: 'Context rule: Detected question about work authorization in a specific place',
  },

  // ── Experience vs General Technical ──
  {
    pattern: /\b(?:how\s+many\s+years|years\s+of)\s+.*?\s+experience\b/i,
    intent: 'YEARS_OF_EXPERIENCE',
    canonicalField: 'experience.years',
    confidence: 0.95,
    reasoning: 'Context rule: Detected quantitative question about years of experience',
  },
];

export function runContextEngine(context: ExtractedQuestion): ContextMatch | null {
  const fullText = normalizeSemantic(context.questionText);

  if (!fullText) return null;

  for (const rule of CONTEXT_RULES) {
    if (rule.exclude && rule.exclude.test(fullText)) continue;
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
