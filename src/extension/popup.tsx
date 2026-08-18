import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { sendRuntime } from './bridge';
import { PipelineReportViewer } from './pipelineReportViewer';
import type { PipelineTrace } from '../shared/inspectorTypes';
import type { PlannedFill } from '../shared/types';

/* ── SVG Icons ───────────── */
const IconSettings = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const IconRefresh = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

const IconSolidCheck = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconCross = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18"></path><path d="M6 6l12 12"></path></svg>
);

const IconEmptyCircle = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
  </svg>
);

const IconLogo = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="jr-brand-logo">
    <path d="M12 2L2 7l10 5 10-5-10-5z" />
    <path d="M2 17l10 5 10-5" />
    <path d="M2 12l10 5 10-5" />
  </svg>
);

const AnimatedBrandText = () => {
  const words = ["Autofill", "Intelligence", "Agent", "Engine"];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      <span>Universal</span>
      <span style={{ position: 'relative', display: 'inline-block', width: '85px', height: '1.2em' }}>
        {words.map((word, i) => {
          const isActive = i === index;
          let y = '20px';
          let opacity = 0;
          let rotateX = '90deg';
          
          if (isActive) {
            y = '0px';
            opacity = 1;
            rotateX = '0deg';
          } else if (i === (index - 1 + words.length) % words.length) {
            y = '-20px';
            opacity = 0;
            rotateX = '-90deg';
          }

          return (
            <span
              key={word}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transform: `translateY(${y}) rotateX(${rotateX})`,
                opacity: opacity,
                transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
                color: 'var(--accent)',
                transformOrigin: 'center center'
              }}
            >
              {word}
            </span>
          );
        })}
      </span>
    </span>
  );
};

/* ── Field label presentation ─────────────────────────────
 * PRODUCTION RULE: the popup must NEVER invent generic placeholder names
 * ("Free Text", "Answer", "Custom"). Every row shows either its clean
 * classified name (deterministic fields) or the ORIGINAL extracted question
 * (free-form / behavioral / skill / technical questions and anything the
 * engine could only bucket generically). */
const GENERIC_TITLE_PATTERNS: Array<(canonical: string) => boolean> = [
  (c) => c === 'custom.freeText' || c === 'custom.answer',
  (c) => c.startsWith('behavioral.'),
  (c) => c.startsWith('technical.'),
  (c) => c.startsWith('skill.'),
];

function canonicalPrettyName(canonical: string): string {
  const part = canonical.split('.')[1] ?? canonical;
  return part.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());
}

export function displayFillTitle(fill: PlannedFill): string {
  const canonical = fill.prediction?.canonicalField;
  const raw = (fill.label ?? '').trim();
  // predictControls falls back to the raw canonicalField string when extraction
  // produced nothing useful ("Your answer", "Required", ...) — that is not a label
  // we may show the user (it renders as "custom.freeText" → "Free Text" style junk).
  const original = raw && /^\w+\.\w+$/.test(raw) ? '' : raw;
  const looksGeneric = !canonical || GENERIC_TITLE_PATTERNS.some((test) => test(canonical));

  if (looksGeneric) {
    // Show the real extracted question. If extraction somehow produced nothing,
    // say so explicitly rather than inventing a name.
    if (original.length > 1) return original;
    const fallbackQuestion = (fill.prediction?.originalQuestion ?? '').trim();
    if (fallbackQuestion.length > 1 && !/^\w+\.\w+$/.test(fallbackQuestion)) return fallbackQuestion;
    return 'Unidentified question';
  }

  return canonicalPrettyName(canonical);
}

export function Popup() {
  const [error, setError] = useState<string | null>(null);
  const [hasProfile, setHasProfile] = useState<boolean>(false);
  
  type State = 'idle' | 'scanning' | 'preview' | 'success';
  const [state, setState] = useState<State>('idle');
  const [plannedFills, setPlannedFills] = useState<PlannedFill[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const filledCount = plannedFills.filter(f => f.status === 'VERIFIED_SUCCESS').length;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fillState, setFillState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [developerMode, setDeveloperMode] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [traces, setTraces] = useState<PipelineTrace[]>([]);

  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      setError('Extension context not found.');
      return;
    }

    const port = chrome.runtime.connect({ name: 'ua-popup' });
    const messageListener = (msg: any) => {
      if (msg.type === 'SCAN_TIMEOUT_WARNING') {
        setError('Scan took longer than expected on this page — some fields further down may be missing. You can rescan to check.');
      }
      if (msg.type === 'FIELD_STATE_CHANGE' && msg.fill) {
        setPlannedFills((prev) => {
          const idx = prev.findIndex((f) => f.fieldId === msg.fill.fieldId);
          if (idx !== -1) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...msg.fill };
            return next;
          }
          return prev;
        });
      }
    };
    port.onMessage.addListener(messageListener);
    // Also listen to broadcast messages in case they are sent without port
    chrome.runtime.onMessage.addListener(messageListener);
    
    chrome.storage.local.get('developerMode', (res) => { setDeveloperMode(!!res.developerMode); });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_INSPECTOR_TRACES' }, (res) => {
          if (res?.ok && res.data?.traces) setTraces(res.data.traces);
        });
      }
    });
    
    sendRuntime({ type: 'GET_PROFILE' }).then((res) => {
      const profile = res.data as { fullName?: string; email?: string; phone?: string } | undefined;
      const profileReady = Boolean(res.ok && profile?.fullName?.trim() && profile.email?.trim() && profile.phone?.trim());
      setHasProfile(profileReady);
      if (profileReady) {
        startScan();
      }
    });

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
      port.disconnect();
    };
  }, []);

  const startScan = async () => {
    try {
      setError(null);
      setState('scanning');
      
      const res = await sendRuntime({ type: 'SCAN_AND_PREDICT' } as any);
      if (!res.ok) throw new Error(res.error || 'Failed to scan page.');
      
      const data = res.data as { plannedFills: PlannedFill[] };
      setPlannedFills(data.plannedFills);
      setState(data.plannedFills.length > 0 ? 'preview' : 'idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error occurred.');
      setState('idle');
    }
  };
  
  const applyFills = async (fillsToApply: PlannedFill[]) => {
    try {
      setError(null);
      setFillState('loading');
      
      // Artificial delay so the Stateful Button's loading animation actually has time to play
      // (otherwise it applies fills in 10ms and skips straight to success!)
      await new Promise(r => setTimeout(r, 800));
      
      const applyPayload = fillsToApply.map(f => ({ fieldId: f.fieldId, value: f.value }));
      const res = await sendRuntime({ type: 'APPLY_CONFIRMED_FILLS', fills: applyPayload } as any);
      if (!res.ok) throw new Error(res.error || 'Failed to apply fills.');
      
      const data = res.data as { results: Array<{ fieldId: string, outcome: string, diagnosticReason?: string }> };
      
      if (data && Array.isArray(data.results)) {
        setPlannedFills((prev) => {
          return prev.map((f) => {
            const result = data.results.find((r) => r.fieldId === f.fieldId);
            if (result) {
              return { 
                ...f, 
                status: result.outcome as any,
                ...(result.diagnosticReason ? { diagnosticReason: result.diagnosticReason } : {})
              };
            }
            return f;
          });
        });
      }

      setFillState('success');
      setCanUndo(true);
      
      // Keep success state on the button for 1 second before transitioning screen
      await new Promise(r => setTimeout(r, 1000));
      setState('success');
      setFillState('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error occurred.');
      setFillState('idle');
    }
  };

  const applyAutoBatch = () => {
    const autoFills = plannedFills.filter(f => f.band === 'auto' && !f.isUserEdited);
    if (autoFills.length > 0) void applyFills(autoFills);
  };
  
  const undoLastFill = async () => {
    try {
      setError(null);
      const res = await sendRuntime({ type: 'UNDO_LAST_FILL' } as any);
      if (!res.ok) throw new Error(res.error || 'Failed to undo.');
      setCanUndo(false);
      
      setPlannedFills((prev) => prev.map(f => ({ ...f, status: 'READY' })));
      setState('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error occurred.');
    }
  };

  const openSettings = () => {
    if (chrome.runtime?.openOptionsPage) void chrome.runtime.openOptionsPage();
  };

  const editableFills = plannedFills.filter(f => !f.isUserEdited && f.band === 'auto');
  const reviewFills = plannedFills.filter(f => !f.isUserEdited && f.band === 'review');
  const visibleFills = plannedFills.filter(f => f.band !== 'skip');
  const totalFields = visibleFills.length;
  const filledFills = visibleFills.filter((fill) => {
    return fill.status === 'VERIFIED_SUCCESS';
  });
  let progressPercent = totalFields === 0 ? 0 : Math.round((filledFills.length / totalFields) * 100);
  if (state === 'scanning') progressPercent = 0;

  return (
    <div className="popup-root">
      <div className="popup-inner">
        
        {/* Brand Header */}
        <div className="jr-brand-header">
          <div className="jr-brand-title">
            <IconLogo />
            <AnimatedBrandText />
          </div>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button onClick={() => void startScan()} className="popup-btn ghost" style={{ width: 'auto', padding: '6px' }} title="Scan page again" disabled={state === 'scanning'}>
              <IconRefresh />
            </button>
            <button onClick={openSettings} className="popup-btn ghost" style={{ width: 'auto', padding: '6px' }} title="Settings">
              <IconSettings />
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{ color: 'var(--danger)', fontSize: '12px', padding: '8px', background: 'var(--danger-subtle)', borderRadius: '8px', marginBottom: '12px' }}>
            {error}
          </div>
        )}

        {/* First-run setup */}
        {!hasProfile && (
          <div className="jr-empty-state">
            <div className="jr-eyebrow">Get started</div>
            <h2>Your profile is not ready yet</h2>
            <p>Add your name, email, and phone once. Universal Autofill keeps your profile on this device and asks before filling sensitive answers.</p>
            <button className="jr-btn primary" onClick={openSettings}>Set up my profile</button>
          </div>
        )}

        {/* Idle / No Fields */}
        {hasProfile && state === 'idle' && (
          <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--muted)', fontSize: '13px' }}>
            No supported application fields detected yet. Scroll to the form and scan again.
          </div>
        )}

        {/* Scanning state */}
        {hasProfile && state === 'scanning' && (
          <div style={{ padding: '12px 0' }}>
            <div className="jr-progress-container" style={{ justifyContent: 'flex-start' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                <span className="ai-pixel-loader">
                  <span /><span /><span />
                  <span /><span /><span />
                  <span /><span /><span />
                </span>
                <span className="ai-shimmer">Analyzing semantic context...</span>
              </span>
            </div>
            <div className="jr-progress-bar-bg">
              <div className="jr-progress-bar-fill scanning" style={{ width: '100%' }} />
            </div>
          </div>
        )}

        {/* Preview / Success States */}
        {hasProfile && (state === 'preview' || state === 'success') && (
          <>
            <div className="jr-progress-container">
              <span>{state === 'success' ? 'Fields Filled' : 'Ready to Autofill'} <span style={{ color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{progressPercent}%</span></span>
              <button onClick={() => window.close()} className="popup-btn ghost" style={{ width: 'auto', padding: '4px', fontSize: '11px', fontWeight: 600 }}>Cancel</button>
            </div>
            
            <div className="jr-progress-bar-bg">
              <div className="jr-progress-bar-fill" style={{ width: `${progressPercent}%` }} />
            </div>

            <div className="jr-summary-grid">
              <div><strong>{editableFills.length}</strong><span>safe to fill</span></div>
              <div className={reviewFills.length ? 'jr-summary-review' : ''}><strong>{reviewFills.length}</strong><span>need review</span></div>
            </div>

            {plannedFills.some(f => f.status === 'FAILED' && f.diagnosticReason === 'INACCESSIBLE') && (
              <div style={{ color: 'var(--warn)', fontSize: '11px', padding: '8px 0', fontWeight: 500, textAlign: 'center' }}>
                Part of this form is in an inaccessible frame and cannot be autofilled.
              </div>
            )}

            <div className="jr-field-list" style={{ gap: 0, paddingRight: 0 }}>
              {visibleFills.map((fill, i) => {
                const outcome = fill.status;
                const isFilled = outcome === 'VERIFIED_SUCCESS';
                const isFailed = outcome === 'FAILED';
                const canAccept = (!outcome || outcome === 'DETECTED' || outcome === 'PLANNING' || outcome === 'READY') && fill.band === 'review';
                const isExpanded = expandedId === fill.fieldId;
                
                return (
                  <div className="ai-task" key={fill.fieldId}>
                    <button 
                      className="ai-task-head" 
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : fill.fieldId)}
                    >
                      {isFilled ? (
                        <span className="ai-task-done">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"></path></svg>
                        </span>
                      ) : (
                        <span className="ai-task-ring">
                          {outcome === 'ATTEMPTING' || outcome === 'VERIFYING' ? (
                             <svg width="24" height="24" style={{ animation: 'spin 1s linear infinite' }}><circle cx="12" cy="12" r="11" fill="none" stroke="var(--brand)" strokeWidth="2" strokeDasharray="16" strokeDashoffset="0"></circle></svg>
                          ) : (
                             <svg width="24" height="24"><circle cx="12" cy="12" r="11" fill="none" stroke={canAccept ? "var(--review)" : isFailed ? "var(--danger)" : "var(--border-strong)"} strokeWidth="2"></circle></svg>
                          )}
                        </span>
                      )}
                      
                      <span className="ai-task-title" style={{ color: canAccept ? 'var(--review)' : isFailed ? 'var(--danger)' : 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={displayFillTitle(fill)}>
                        {displayFillTitle(fill)}
                      </span>
                      
                      <span className="ai-task-meta" style={{ 
                        maxWidth: '120px', 
                        whiteSpace: 'nowrap', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis' 
                      }}>
                        {String(fill.value || '(empty)')}
                      </span>
                      
                      {fill.band === 'review' && !isFilled && !isFailed && (
                        <span className="ai-pill" style={{ background: 'var(--review-subtle)', color: 'var(--review)' }}>Review</span>
                      )}
                      
                      <svg className="ai-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"></path></svg>
                    </button>
                    
                    <div className="ai-collapse">
                      <div>
                        <div className="ai-task-body">
                          <span className="gutter"></span>
                          <div className="ai-task-lines">
                            <div className="ai-task-line">
                              <span className="label">Recommended value</span>
                              <span className="value" title={String(fill.value)} style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{String(fill.value)}</span>
                            </div>
                            {fill.prediction?.canonicalField && (
                              <div className="ai-task-line">
                                <span className="label">Predicted Type</span>
                                <span className="value">{fill.prediction.canonicalField}</span>
                              </div>
                            )}
                            <div className="ai-task-line">
                              <span className="label">Field ID</span>
                              <span className="value" title={fill.fieldId} style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fill.fieldId}</span>
                            </div>
                            <div className="ai-task-line">
                              <span className="label">Confidence</span>
                              <span className="value">
                                {fill.prediction?.confidence ? `${Math.round(fill.prediction.confidence * 100)}%` : 'Manual'}
                              </span>
                            </div>
                            {isFailed && (
                              <div className="ai-task-line">
                                <span className="label">Failure Reason</span>
                                <span className="value" style={{ color: 'var(--danger)' }}>{fill.diagnosticReason} {fill.subreason ? `(${fill.subreason})` : ''}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Bottom CTA Bar */}
      {hasProfile && state === 'preview' && editableFills.length > 0 && (
        <div className="jr-bottom-bar">
          <button 
            className="jr-btn primary" 
            onClick={applyAutoBatch}
            disabled={fillState !== 'idle'}
            style={{ position: 'relative', overflow: 'hidden' }}
          >
            <span style={{ 
              opacity: fillState === 'idle' ? 1 : 0, 
              transform: fillState === 'idle' ? 'translateY(0)' : 'translateY(-10px)',
              transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              position: fillState === 'idle' ? 'relative' : 'absolute'
            }}>
              Fill {editableFills.length} safe fields
            </span>
            
            <span style={{ 
              opacity: fillState === 'loading' ? 1 : 0,
              transform: fillState === 'loading' ? 'translateY(0)' : fillState === 'idle' ? 'translateY(10px)' : 'translateY(-10px)',
              transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              position: fillState === 'loading' ? 'relative' : 'absolute',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="spin">
                <circle cx="12" cy="12" r="10" strokeOpacity="0.25"></circle>
                <path d="M12 2a10 10 0 0 1 10 10"></path>
              </svg>
              Applying...
            </span>

            <span style={{ 
              opacity: fillState === 'success' ? 1 : 0,
              transform: fillState === 'success' ? 'translateY(0)' : 'translateY(10px)',
              transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              position: fillState === 'success' ? 'relative' : 'absolute',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5"></path>
              </svg>
              Done!
            </span>
          </button>
          {reviewFills.length > 0 && <button className="jr-btn secondary" onClick={openSettings}>Review {reviewFills.length} sensitive or uncertain fields</button>}
        </div>
      )}

      {hasProfile && state === 'success' && (
        <div className="jr-bottom-bar">
          <button className="jr-btn secondary" onClick={undoLastFill}>
            Undo
          </button>
          <button className="jr-btn primary" onClick={() => void startScan()}>
            Scan for new fields
          </button>
        </div>
      )}
    </div>
  );
}
