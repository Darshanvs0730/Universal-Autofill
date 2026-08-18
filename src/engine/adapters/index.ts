import type { ControlTarget } from '../controls';
import type { FieldExecutionState, FailureReason } from '../../shared/types';

export interface VerificationResult {
  outcome: FieldExecutionState;
  diagnosticReason?: FailureReason | string;
  expectedValue?: string;
  actualDOMValue?: string;
  rawDOMValue?: string;
  normalizedDOMValue?: string;
}

export interface InteractionAdapter {
  name: string;
  
  /**
   * Returns true if this adapter can handle the given control based on semantics or capability.
   */
  canHandle(control: ControlTarget): boolean;
  
  /**
   * Attempts to set the value on the control and dispatch necessary events.
   * Returns true if the attempt was successfully dispatched, false otherwise.
   * This is NOT proof of verification.
   */
  apply(control: ControlTarget, value: string | boolean): boolean;
  
  /**
   * Verifies the observable DOM/ARIA state of the control against the expected value.
   * Must wait for any framework render cycles (e.g. via requestAnimationFrame or setTimeout) 
   * before asserting the state.
   */
  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult>;

  /**
   * Optional second-attempt strategy invoked after verify() fails. Uses a DIFFERENT
   * interaction approach (e.g. driving the custom overlay for a hidden select, or
   * awaiting the option click before declaring success). Resolve `true` when the
   * alternate strategy was dispatched; the caller re-verifies afterwards.
   */
  retryApply?: (control: ControlTarget, value: string | boolean) => Promise<boolean>;
}
export * from './nativeText';
export * from './nativeSelect';
export * from './nativeCheckable';
export * from './ariaCheckable';
export * from './ariaCombobox';
export * from './resumeUpload';
