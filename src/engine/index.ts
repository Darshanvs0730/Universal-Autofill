import type { ExtractedQuestion, FieldPrediction, ProfileRecord, CanonicalField } from '../shared/types';
import { getConfidenceBand, predictField } from './scoring';
import { getChoiceAnswer, resolveControlValue, type ControlTarget } from './controls';

export function analyzeField(context: ExtractedQuestion, profile: ProfileRecord): FieldPrediction | null {
  return predictField(context, profile);
}

export function planControlFill(context: ExtractedQuestion, profile: ProfileRecord, control: ControlTarget) {
  if (control.kind === 'iframe') {
    return { prediction: null, band: 'skip' as const, value: null, outcome: 'inaccessible', diagnosticReason: 'cross-origin-iframe' };
  }

  const prediction = predictField(context, profile);
  if (!prediction) return { prediction: null, band: 'skip' as const, value: null };

  const band = getConfidenceBand(prediction.confidence, prediction.canonicalField);
  const choiceAnswer = getChoiceAnswer(prediction.canonicalField, profile);
  const value = resolveControlValue(prediction, control) ?? choiceAnswer ?? null;

  return { prediction, band, value };
}

export function inferBand(confidence: number, canonicalField?: CanonicalField) {
  return getConfidenceBand(confidence, canonicalField);
}

export { resolveControlValue };
export type { ControlTarget };
