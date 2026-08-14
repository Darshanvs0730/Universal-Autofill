import type { AutofillSession, FieldContext, FieldPrediction, ProfileRecord } from './types';
import type { AutofillFieldResult } from './types';

export type RuntimeMessage =
  | { type: 'GET_PROFILE' }
  | { type: 'SAVE_PROFILE'; profile: ProfileRecord }
  | { type: 'BEGIN_AUTOFILL'; tabId: number }
  | { type: 'SCAN_PAGE' }
  | { type: 'SCAN_PAGE_RESULT'; url: string; targets: Array<{ fieldId: string; context: FieldContext }> }
  | { type: 'SCAN_AND_PREDICT'; profile: ProfileRecord }
  | { type: 'SCAN_AND_PREDICT_RESULT'; url: string; plannedFills: import('./types').PlannedFill[] }
  | { type: 'APPLY_CONFIRMED_FILLS'; fills: Array<{ fieldId: string; value: string | string[] | boolean }> }
  | { type: 'UNDO_LAST_FILL' }
  | { type: 'DYNAMIC_FIELDS_AVAILABLE'; count: number }
  | { type: 'UNDO_RESULT'; ok: boolean }
  | { type: 'APPLY_AUTOFILL'; profile: ProfileRecord }
  | { type: 'APPLY_RESULTS'; results: AutofillFieldResult[]; session: AutofillSession }
  | { type: 'ANALYZE_FIELD'; fieldId: string; context: FieldContext }
  | { type: 'FIELD_PREDICTION'; fieldId: string; prediction: FieldPrediction | null }
  | { type: 'SESSION_COMPLETE'; session: AutofillSession }
  | { type: 'SAVE_CORRECTION'; fieldSignature: string; canonicalField: string; value: string }
  | { type: 'SCAN_TIMEOUT_WARNING' }
  | { type: 'PING' };

export interface RuntimeResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
