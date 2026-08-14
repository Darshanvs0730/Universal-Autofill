import type { AutofillFieldResult, FieldPrediction } from '../shared/types';

export interface CorrectionRecord {
  site: string;
  fieldSignature: string;
  original?: FieldPrediction | null;
  correctedValue: string;
  createdAt: number;
}

const memoryKey = 'universal-autofill-learning';

export async function loadCorrections(): Promise<CorrectionRecord[]> {
  const raw = localStorage.getItem(memoryKey);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as CorrectionRecord[];
  } catch {
    return [];
  }
}

export async function saveCorrection(record: CorrectionRecord): Promise<void> {
  const current = await loadCorrections();
  const next = [record, ...current].slice(0, 1000);
  localStorage.setItem(memoryKey, JSON.stringify(next));
}

export function fieldSignatureFromResult(result: AutofillFieldResult): string {
  return `${result.fieldId}:${result.prediction?.canonicalField ?? 'unknown'}`;
}

export function recordCorrection(site: string, result: AutofillFieldResult, correctedValue: string): CorrectionRecord {
  return {
    site,
    fieldSignature: fieldSignatureFromResult(result),
    original: result.prediction,
    correctedValue,
    createdAt: Date.now(),
  };
}
