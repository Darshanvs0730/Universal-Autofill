import { useState, useEffect } from 'react';
import { sendRuntime } from './bridge';
import type { AutofillSession } from '../shared/types';

export function HistoryView() {
  const [sessions, setSessions] = useState<AutofillSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const res = await sendRuntime({ type: 'GET_HISTORY' } as any);
    if (res.ok) {
      setSessions((res.data as AutofillSession[]) ?? []);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '28px 0', color: '#7A6B60', fontSize: '13px' }}>
        Loading history...
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="popup-empty">
        <div className="popup-empty-icon" style={{ color: '#7A6B60', background: '#F3EDE8' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18" />
            <path d="M7 15l4-6 4 3 5-8" />
          </svg>
        </div>
        <h3 style={{ fontSize: 14 }}>No activity yet</h3>
        <p>Fill your first application form and your history will show up here.</p>
      </div>
    );
  }

  const totalFields = sessions.reduce((sum, s) => sum + s.results.length, 0);
  const totalFilled = sessions.reduce((sum, s) => sum + s.results.filter(r => r.outcome === 'VERIFIED_SUCCESS').length, 0);
  const successRate = totalFields > 0 ? Math.round((totalFilled / totalFields) * 100) : 0;

  const domains = new Set(sessions.map(s => {
    try { return new URL(s.url).hostname; } catch { return s.url; }
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Stats row */}
      <div className="popup-stats-row">
        <div className="popup-stat-card">
          <span className="stat-num">{sessions.length}</span>
          <span className="stat-label">Sessions</span>
        </div>
        <div className="popup-stat-card green">
          <span className="stat-num">{totalFilled}</span>
          <span className="stat-label">Fields filled</span>
        </div>
        <div className="popup-stat-card accent">
          <span className="stat-num">{successRate}%</span>
          <span className="stat-label">Success rate</span>
        </div>
      </div>

      {/* Portals used */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#7A6B60', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
          Portals used
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {Array.from(domains).slice(0, 5).map((d) => (
            <span key={d} style={{
              fontSize: 11,
              fontWeight: 600,
              background: '#F3EDE8',
              border: '1px solid #E2D8CF',
              color: '#3D3229',
              padding: '3px 9px',
              borderRadius: 99,
            }}>{d}</span>
          ))}
        </div>
      </div>

      {/* Recent sessions */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#7A6B60', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
          Recent activity
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {sessions.slice(0, 5).map((session) => {
            const filled = session.results.filter(r => r.outcome === 'VERIFIED_SUCCESS').length;
            const total = session.results.length;
            const date = new Date(session.createdAt);
            const timeStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            let domain = session.url;
            try { domain = new URL(session.url).hostname; } catch {}

            return (
              <div key={session.sessionId} style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 2px',
                borderBottom: '1px solid #F3EDE8',
              }}>
                <div style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: 'rgba(196, 112, 75, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#C4704B',
                  flexShrink: 0,
                }}>
                  {domain.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#1A1412', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {domain.replace(/^www\./, '')}
                  </div>
                  <div style={{ fontSize: 10, color: '#A89890', marginTop: 1 }}>{timeStr}</div>
                </div>
                <div style={{ fontSize: 11, color: '#7A6B60', textAlign: 'right' }}>
                  <strong style={{ color: '#4A7C59' }}>{filled}</strong>/{total}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}