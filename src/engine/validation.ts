import type { AutofillFieldResult } from '../shared/types';

export function validateResults(results: AutofillFieldResult[]) {
  return results.filter((result) => result.band !== 'skip' || result.outcome === 'VERIFIED_SUCCESS' || result.prediction !== null);
}

export function hasNoHallucination(results: AutofillFieldResult[]) {
  return results.every((result) => result.band !== 'auto' || Boolean(result.prediction?.recommendedAnswer));
}

export function isSafeToApply(result: AutofillFieldResult) {
  return result.band === 'auto' && result.outcome === 'VERIFIED_SUCCESS' && Boolean(result.prediction?.recommendedAnswer);
}
