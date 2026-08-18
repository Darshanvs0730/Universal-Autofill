import type { PipelineTrace, StageReport, CandidateReport, DOMInfo, ContextSnapshot, EngineStage } from '../shared/inspectorTypes';
import type { ExtractedQuestion } from '../shared/types';

// Global observer instance for the content script
class PipelineObserverImpl {
  private traces = new Map<string, PipelineTrace>();
  private activeFieldId: string | null = null;
  private isEnabled = false;

  public enable() {
    this.isEnabled = true;
  }

  public disable() {
    this.isEnabled = false;
    this.traces.clear();
  }

  public getIsEnabled() {
    return this.isEnabled;
  }

  public setActiveTrace(fieldId: string) {
    if (!this.isEnabled) return;
    this.activeFieldId = fieldId;
  }

  public beginTrace(fieldId: string, dom: DOMInfo) {
    if (!this.isEnabled) return;
    this.activeFieldId = fieldId;
    this.traces.set(fieldId, {
      fieldId,
      totalTimeMs: 0,
      dom,
      extraction: { resolvedFrom: 'unknown', questionText: '', timeMs: 0 },
      stages: [],
      candidates: [],
      learning: { previouslyCorrected: false, correctionCount: 0, boostApplied: 0, siteMemoryApplied: false },
      final: { canonicalField: null, confidence: 0, decision: 'SKIP' }
    });
  }

  public recordExtraction(resolvedFrom: string, questionText: string, timeMs: number) {
    if (!this.isEnabled || !this.activeFieldId) return;
    const trace = this.traces.get(this.activeFieldId);
    if (trace) {
      trace.extraction = { resolvedFrom, questionText, timeMs };
      trace.totalTimeMs += timeMs;
    }
  }

  private pendingSemanticAliases: string[] = [];

  public addSemanticMatchAlias(alias: string) {
    if (!this.isEnabled) return;
    if (!this.pendingSemanticAliases.includes(alias)) {
      this.pendingSemanticAliases.push(alias);
    }
  }

  public recordStage(stage: StageReport) {
    if (!this.isEnabled || !this.activeFieldId) return;
    const trace = this.traces.get(this.activeFieldId);
    if (trace) {
      if (stage.stageName === 'Semantic') {
        stage.matchedAliases = [...this.pendingSemanticAliases];
        this.pendingSemanticAliases = [];
      }
      trace.stages.push(stage);
      trace.totalTimeMs += stage.timeMs;
    }
  }

  public recordCandidates(candidates: CandidateReport[]) {
    if (!this.isEnabled || !this.activeFieldId) return;
    const trace = this.traces.get(this.activeFieldId);
    if (trace) {
      trace.candidates = candidates;
    }
  }

  public recordFinal(fieldId: string, canonicalField: string | null, confidence: number, decision: 'AUTO_FILL' | 'REVIEW' | 'SKIP', timeMs: number) {
    if (!this.isEnabled) return;
    const trace = this.traces.get(fieldId);
    if (trace) {
      trace.final = { canonicalField, confidence, decision };
      trace.totalTimeMs += timeMs;
    }
  }

  public recordExecution(fieldId: string, execution: NonNullable<PipelineTrace['execution']>) {
    if (!this.isEnabled) return;
    const trace = this.traces.get(fieldId);
    if (trace) {
      trace.execution = execution;
      trace.totalTimeMs += execution.timeMs;
    }
  }

  public getTrace(fieldId: string): PipelineTrace | undefined {
    return this.traces.get(fieldId);
  }

  public getAllTraces(): PipelineTrace[] {
    return Array.from(this.traces.values());
  }
}

export const PipelineObserver = new PipelineObserverImpl();
