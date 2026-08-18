import type { AutofillSession, ExtractedQuestion, FieldPrediction, ProfileRecord, CanonicalField } from './types';
import type { AutofillFieldResult } from './types';

export type RuntimeMessage =
  | { type: 'GET_PROFILE' }
  | { type: 'SAVE_PROFILE'; profile: ProfileRecord }
  | { type: 'BEGIN_AUTOFILL'; tabId: number }
  | { type: 'SCAN_PAGE' }
  | { type: 'SCAN_PAGE_RESULT'; url: string; targets: Array<{ fieldId: string; context: ExtractedQuestion }> }
  | { type: 'SCAN_AND_PREDICT'; profile: ProfileRecord }
  | { type: 'SCAN_AND_PREDICT_RESULT'; url: string; plannedFills: import('./types').PlannedFill[] }
  | { type: 'APPLY_CONFIRMED_FILLS'; fills: Array<{ fieldId: string; value: string | string[] | boolean }> }
  | { type: 'UNDO_LAST_FILL' }
  | { type: 'DYNAMIC_FIELDS_AVAILABLE'; count: number }
  | { type: 'UNDO_RESULT'; ok: boolean }
  | { type: 'APPLY_AUTOFILL'; profile: ProfileRecord }
  | { type: 'APPLY_RESULTS'; results: AutofillFieldResult[]; session: AutofillSession }
  | { type: 'ANALYZE_FIELD'; fieldId: string; context: ExtractedQuestion }
  | { type: 'FIELD_PREDICTION'; fieldId: string; prediction: FieldPrediction | null }
  | { type: 'SESSION_COMPLETE'; session: AutofillSession }
  | { type: 'SAVE_CORRECTION'; fieldSignature: string; canonicalField: string; value: string }
  | { type: 'SCAN_TIMEOUT_WARNING' }
  | { type: 'PING' }
  // Multiple profiles
  | { type: 'GET_PROFILES' }
  | { type: 'GET_ACTIVE_PROFILE' }
  | { type: 'SET_ACTIVE_PROFILE'; id: string }
  | { type: 'CREATE_PROFILE'; name: string }
  | { type: 'DELETE_PROFILE'; id: string }
  | { type: 'RENAME_PROFILE'; id: string; name: string }
  // History
  | { type: 'GET_HISTORY' }
  // Custom aliases
  | { type: 'GET_ALIASES' }
  | { type: 'SAVE_ALIAS'; alias: { from: string; to: CanonicalField } }
  | { type: 'DELETE_ALIAS'; from: string }
  // Keyboard shortcut
  | { type: 'TRIGGER_AUTOFILL' }
  // Inspector
  | { type: 'GET_INSPECTOR_TRACES' };

export interface RuntimeResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
