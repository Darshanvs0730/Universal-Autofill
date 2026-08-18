import { useState, useEffect } from 'react';
import { sendRuntime } from './bridge';

interface Alias { from: string; to: string; }

const CANONICAL_FIELDS = [
  'personal.fullName', 'personal.firstName', 'personal.lastName',
  'contact.email', 'contact.phone', 'contact.phoneCountryCode',
  'address.currentLocation', 'address.currentCity', 'address.pinCode',
  'education.college', 'education.degree', 'education.graduationYear',
  'employment.currentEmployer', 'employment.currentJobTitle',
  'preferences.noticePeriod', 'preferences.workMode',
  'experience.years',
];

const IconBook = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const IconTrash = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

export function AliasesView() {
  const [aliases, setAliases] = useState<Alias[]>([]);
  const [newFrom, setNewFrom] = useState('');
  const [newTo, setNewTo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    const res = await sendRuntime({ type: 'GET_ALIASES' } as any);
    if (res.ok) setAliases(res.data as Alias[] ?? []);
  };

  const saveAlias = async () => {
    const from = newFrom.trim().toLowerCase();
    if (!from || !newTo) { setError('Both fields are required.'); return; }
    const res = await sendRuntime({ type: 'SAVE_ALIAS', alias: { from, to: newTo } } as any);
    if (res.ok) {
      setNewFrom('');
      setNewTo('');
      setError('');
      load();
    } else {
      setError(res.error || 'Failed to save alias.');
    }
  };

  const deleteAlias = async (from: string) => {
    await sendRuntime({ type: 'DELETE_ALIAS', from } as any);
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Add alias */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#7A6B60', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
          Teach a new field name
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={newFrom}
            onChange={(e) => { setNewFrom(e.target.value); setError(''); }}
            placeholder="Field label (e.g. 'tele no')"
            style={{
              flex: 1, padding: '9px 12px',
              border: '1px solid #E2D8CF', borderRadius: 8,
              background: '#FFFFFF', color: '#1A1412',
              fontSize: 13, outline: 'none',
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') saveAlias(); }}
          />
          <select
            value={newTo}
            onChange={(e) => { setNewTo(e.target.value); setError(''); }}
            style={{
              flex: 1, padding: '9px 12px',
              border: '1px solid #E2D8CF', borderRadius: 8,
              background: '#FFFFFF', color: '#1A1412',
              fontSize: 13, outline: 'none',
            }}
          >
            <option value="">Select field...</option>
            {CANONICAL_FIELDS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <button
            onClick={saveAlias}
            style={{
              padding: '9px 18px',
              background: '#C4704B',
              color: '#fff',
              border: 'none', borderRadius: 8,
              cursor: 'pointer',
              fontSize: 13, fontWeight: 700,
              transition: 'background 0.15s',
              whiteSpace: 'nowrap',
            }}
          >
            Add
          </button>
        </div>
        {error && <div style={{ fontSize: 11, color: '#A84332', marginTop: 5 }}>{error}</div>}
      </div>

      {/* Aliases list */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#7A6B60', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconBook /> Saved aliases
          {aliases.length > 0 && (
            <span style={{ background: '#F3EDE8', color: '#7A6B60', padding: '1px 7px', borderRadius: 99, fontSize: 10, fontWeight: 700 }}>
              {aliases.length}
            </span>
          )}
        </div>

        {aliases.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#A89890', fontSize: 13, background: '#F3EDE8', borderRadius: 10, border: '1px dashed #E2D8CF' }}>
            No aliases yet. Teach the engine new labels to improve detection.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {aliases.map((a, i) => (
              <div key={i} style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                background: '#FFFFFF',
                border: '1px solid #E2D8CF',
                borderRadius: 10,
              }}>
                <span style={{ fontSize: 12, color: '#1A1412', flex: 1, fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: 500, background: '#F3EDE8', padding: '3px 8px', borderRadius: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.from}
                </span>
                <span style={{ color: '#C4704B', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>→</span>
                <span style={{ fontSize: 12, color: '#4A7C59', flex: 1, fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: 600, background: 'rgba(74,124,89,0.08)', padding: '3px 8px', borderRadius: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.to}
                </span>
                <button
                  onClick={() => deleteAlias(a.from)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#A89890', padding: 4, borderRadius: 6, display: 'flex', flexShrink: 0 }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = '#A84332'; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = '#A89890'; }}
                >
                  <IconTrash />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
