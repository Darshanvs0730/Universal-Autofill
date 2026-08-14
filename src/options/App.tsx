import { useEffect, useMemo, useState } from 'react';
import { getSessions } from '../storage';
import type { AutofillSession } from '../shared/types';
import { ReviewPanel } from '../extension/review';
import { SettingsPanel } from '../extension/settings';
import '../app/App.css';
import '../extension/ui.css';

import type { ReactNode } from 'react';

type TabKey = 'review' | 'settings';

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button className={`options-tab ${active ? 'active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

function StatusChip({ children }: { children: ReactNode }) {
  return <span className="options-chip">{children}</span>;
}

function ReviewStats({ session }: { session?: AutofillSession }) {
  const detected = session?.results.length || 0;
  const filled = session?.results.filter((r) => r.outcome === 'verified' || r.outcome === 'applied_unverified').length || 0;
  const needReview = session?.results.filter((r) => r.band === 'review').length || 0;
  const avgConfidence = session?.results.length
    ? Math.round(session.results.reduce((acc, r) => acc + (r.prediction?.confidence || 0), 0) / session.results.length * 100)
    : 0;

  const hasScan = detected > 0;

  return (
    <div className="review-stats">
      <div className="review-stat">
        <strong>{hasScan ? detected : '—'}</strong>
        <span>Fields detected</span>
      </div>
      <div className="review-stat">
        <strong>{hasScan ? filled : '—'}</strong>
        <span>Filled</span>
      </div>
      <div className="review-stat">
        <strong>{hasScan ? needReview : '—'}</strong>
        <span>Need review</span>
      </div>
      <div className={`review-stat ${hasScan ? 'good' : ''}`}>
        <strong>{hasScan ? `${avgConfidence}%` : '—'}</strong>
        <span>Confidence</span>
      </div>
    </div>
  );
}

function EmptyPanel() {
  return (
    <div className="options-empty">
      <div className="options-empty-title">No autofill activity yet</div>
      <p>Open a form, click Autofill in the popup, then return here to review detected fields.</p>
    </div>
  );
}

/* ── SVG Icons ─────────────────────────────────────────────── */
const IconShieldCheck = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, color: 'var(--success)' }}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </svg>
);

export default function OptionsApp() {
  const [tab, setTab] = useState<TabKey>('review');
  const [session, setSession] = useState<AutofillSession | undefined>(undefined);

  useEffect(() => {
    getSessions().then((sessions) => {
      if (sessions.length > 0) {
        setSession(sessions[0]); // most recent session
      }
    });
  }, []);

  const subtitle = useMemo(
    () => (tab === 'review' ? 'Review and correct fields from the last autofill run.' : 'Manage your profile, privacy, and extension preferences.'),
    [tab],
  );

  const hasScan = (session?.results?.length || 0) > 0;
  const avgConfidence = session?.results?.length
    ? Math.round(session.results.reduce((acc, r) => acc + (r.prediction?.confidence || 0), 0) / session.results.length * 100)
    : 0;

  return (
    <div className="options-shell">
      <header className="options-header">
        <div>
          <div className="options-brand">Universal Autofill</div>
          <div className="options-subtitle">{subtitle}</div>
          <div className="options-chip-row">
            <StatusChip>Manual trigger only</StatusChip>
            <StatusChip>Local-first</StatusChip>
            <StatusChip>Confidence gated</StatusChip>
          </div>
        </div>
        <div className="options-tabs">
          <TabButton active={tab === 'review'} onClick={() => setTab('review')}>
            Review Fields
          </TabButton>
          <TabButton active={tab === 'settings'} onClick={() => setTab('settings')}>
            Settings
          </TabButton>
        </div>
      </header>

      <main className="options-grid">
        <section className="options-main">
          {tab === 'review' ? (
            <div className="review-workspace">
              <div className="options-card hero-card">
                <div className="hero-card-head">
                  <div>
                    <div className="hero-card-kicker">{hasScan ? 'Last autofill run' : 'Control Center'}</div>
                    <h2>Review Panel</h2>
                  </div>
                  {hasScan && <div className="review-score">{avgConfidence}%</div>}
                </div>
                <ReviewStats session={session} />
              </div>

              <div className="options-card">
                <ReviewPanel session={session} />
              </div>

              {hasScan && (
                <div className="options-card action-strip">
                  <button className="options-action primary" onClick={() => alert("The Learning Engine feedback loop is currently in development!")}>Save Corrections</button>
                  <button className="options-action" onClick={() => alert("Undo from the options page is coming soon. Please use the popup to undo!")}>Undo</button>
                </div>
              )}
            </div>
          ) : (
            <div className="settings-workspace">
              <div className="options-card">
                <SettingsPanel />
              </div>
            </div>
          )}
        </section>

        <aside className="options-side">
          <div className="options-card">
            <h2>How it works</h2>
            <ol>
              <li>Open any form</li>
              <li>Click Autofill in the popup</li>
              <li>Review the detected values here</li>
              <li>Save corrections to improve future fills</li>
            </ol>
          </div>
          <div className="options-card">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconShieldCheck /> Privacy
            </h2>
            <p>Your profile is stored locally on this device. No data is sent to any server. The extension only uses your NVIDIA key when AI fallback is needed.</p>
          </div>
          {hasScan ? (
            <div className="options-card">
              <h2>Status</h2>
              <p>Last scan: {session?.results.length} fields detected. Confidence: {avgConfidence}%.</p>
            </div>
          ) : (
            <div className="options-card">
              <h2>Status</h2>
              <EmptyPanel />
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
