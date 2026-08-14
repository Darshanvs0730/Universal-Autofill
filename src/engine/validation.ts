import type { AutofillFieldResult } from '../shared/types';

export function validateResults(results: AutofillFieldResult[]) {
  return results.filter((result) => result.band !== 'skip' || result.outcome === 'verified' || result.outcome === 'applied_unverified' || result.prediction !== null);
}

export function hasNoHallucination(results: AutofillFieldResult[]) {
  return results.every((result) => result.band !== 'auto' || Boolean(result.prediction?.recommendedAnswer));
}

export function isSafeToApply(result: AutofillFieldResult) {
  return result.band === 'auto' && (result.outcome === 'verified' || result.outcome === 'applied_unverified') && Boolean(result.prediction?.recommendedAnswer);
}
