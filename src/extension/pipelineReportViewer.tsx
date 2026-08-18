import React, { useState } from 'react';
import type { PipelineTrace, StageReport } from '../shared/inspectorTypes';

const traceStyle: React.CSSProperties = {
  background: 'var(--surface)',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  marginBottom: '12px',
  overflow: 'hidden',
  fontSize: '13px'
};

const headerStyle: React.CSSProperties = {
  padding: '12px 16px',
  background: 'var(--bg)',
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  cursor: 'pointer'
};

const stageStyle: React.CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid var(--border)'
};

const valueStyle: React.CSSProperties = {
  fontFamily: 'monospace',
  background: 'var(--bg)',
  padding: '2px 6px',
  borderRadius: '4px',
  color: 'var(--accent)'
};

function StageNode({ stage }: { stage: StageReport }) {
  return (
    <div style={stageStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
        <strong>{stage.stageName}</strong>
        <span style={{ color: 'var(--muted)', fontSize: '11px' }}>{stage.timeMs.toFixed(2)}ms</span>
      </div>
      <div style={{ color: stage.matched ? 'var(--success)' : 'var(--muted)', marginBottom: '4px' }}>
        {stage.matched ? '✓ Matched' : '✗ Missed'} - {stage.reason}
      </div>
      <div style={{ fontSize: '12px' }}>
        Confidence: {stage.confidenceBefore.toFixed(2)} → {stage.confidenceAfter.toFixed(2)}
      </div>
      {stage.matchedAliases && stage.matchedAliases.length > 0 && (
        <div style={{ fontSize: '12px', marginTop: '4px' }}>
          Aliases: {stage.matchedAliases.join(', ')}
        </div>
      )}
    </div>
  );
}

export function PipelineReportViewer({ traces }: { traces: PipelineTrace[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (!traces || traces.length === 0) {
    return <div style={{ padding: '20px', textAlign: 'center', color: 'var(--muted)' }}>No traces available.</div>;
  }

  const exportTraces = () => {
    const data = JSON.stringify(traces, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'autofill_pipeline_trace.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '14px' }}>Pipeline Inspector</h3>
        <button className="popup-btn secondary" style={{ width: 'auto', padding: '6px 12px', fontSize: '12px' }} onClick={exportTraces}>
          Export JSON
        </button>
      </div>

      {traces.map((trace) => {
        const isExpanded = expanded === trace.fieldId;
        const finalCandidate = trace.candidates && trace.candidates.length > 0 ? trace.candidates[0].canonicalField : 'None';
        
        return (
          <div key={trace.fieldId} style={traceStyle}>
            <div style={headerStyle} onClick={() => setExpanded(isExpanded ? null : trace.fieldId)}>
              <div>
                <strong style={{ display: 'block', marginBottom: '4px' }}>{trace.extraction?.questionText || 'Unknown'}</strong>
                <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                  {trace.dom?.elementType} • {trace.extraction?.resolvedFrom}
                </span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={valueStyle}>{finalCandidate}</span>
                <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>
                  {trace.totalTimeMs.toFixed(1)}ms
                </div>
              </div>
            </div>

            {isExpanded && (
              <div style={{ background: '#fff' }}>
                <div style={stageStyle}>
                  <strong>Extraction</strong>
                  <div style={{ fontSize: '12px', marginTop: '4px' }}>
                    Source: {trace.extraction?.resolvedFrom}<br/>
                    Selector: {trace.dom?.selector}
                  </div>
                </div>
                {trace.stages && trace.stages.map((stage, i) => (
                  <StageNode key={i} stage={stage} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
