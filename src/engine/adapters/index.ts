import type { ControlTarget } from '../controls';
import type { FillOutcome } from '../../shared/types';

export interface VerificationResult {
  outcome: FillOutcome;
  diagnosticReason?: string;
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
   * Must wait for any framework render cycles (e.g., via requestAnimationFrame or setTimeout) 
   * before asserting the state.
   */
  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult>;
}
export * from './nativeText';
export * from './nativeSelect';
export * from './nativeCheckable';
export * from './ariaCheckable';
export * from './ariaCombobox';
