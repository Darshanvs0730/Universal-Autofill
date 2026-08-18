export type EngineStage = 'Scanner' | 'ATS' | 'Semantic' | 'Context' | 'Question' | 'Behavior' | 'LLM' | 'Confidence' | 'Review' | 'Fill' | 'Learning';

export interface StageReport {
  stageName: EngineStage;
  timeMs: number;
  matched: boolean;
  confidenceBefore: number;
  confidenceAfter: number;
  reason: string;
  matchedAliases?: string[];
  rejectedAliases?: string[];
  rulesFired?: string[];
  rulesRejected?: string[];
  engineNotes?: string;
}

export interface CandidateReport {
  canonicalField: string;
  score: number;
  rejected: boolean;
}

export interface DOMInfo {
  selector: string;
  xpath: string;
  elementType: string;
  visibility: string;
}

export interface ContextSnapshot {
  sectionHeading?: string;
  nearbyText?: string;
  distance: number;
}

export interface PipelineTrace {
  fieldId: string;
  totalTimeMs: number;
  dom: DOMInfo;
  extraction: {
    resolvedFrom: string;
    questionText: string;
    timeMs: number;
  };
  stages: StageReport[];
  candidates: CandidateReport[];
  learning: {
    previouslyCorrected: boolean;
    correctionCount: number;
    boostApplied: number;
    siteMemoryApplied: boolean;
  };
  execution?: {
    adapter: string;
    retries: number;
    expectedValue: string;
    rawDOMValue: string;
    normalizedDOMValue: string;
    timeMs: number;
    failureReason?: string;
  };
  final: {
    canonicalField: string | null;
    confidence: number;
    decision: 'AUTO_FILL' | 'REVIEW' | 'SKIP';
  };
}
