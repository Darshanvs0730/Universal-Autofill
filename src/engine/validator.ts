import type { FieldPrediction } from '../shared/types';

export function validatePrediction(prediction: FieldPrediction | null) {
  if (!prediction) return { ok: false as const, reason: 'no-prediction' as const };
  if (!prediction.recommendedAnswer) return { ok: false as const, reason: 'no-answer' as const };
  if (prediction.confidence < 0.55) return { ok: false as const, reason: 'low-confidence' as const };
  return { ok: true as const };
}
