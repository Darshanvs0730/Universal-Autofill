import { useState, useEffect } from 'react';
import { sendRuntime } from './bridge';
import type { ProfileMeta } from '../storage';

const IconPerson = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const IconPlus = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const IconTrash = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

export function ProfileSwitcher({ embedded }: { embedded?: boolean }) {
  const [metas, setMetas] = useState<ProfileMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [newName, setNewName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const res = await sendRuntime({ type: 'GET_PROFILES' } as any);
    if (res.ok) {
      setMetas((res.data as { metas: ProfileMeta[] }).metas);
    }
    const active = await sendRuntime({ type: 'GET_ACTIVE_PROFILE' } as any);
    if (active.ok) setActiveId(active.data as string | null);
  };

  const switchProfile = async (id: string) => {
    const res = await sendRuntime({ type: 'SET_ACTIVE_PROFILE', id } as any);
    if (res.ok) {
      setActiveId(id);
      setShowMenu(false);
      window.location.reload();
    }
  };

  const createProfile = async () => {
    const name = newName.trim() || 'Untitled';
    const res = await sendRuntime({ type: 'CREATE_PROFILE', name } as any);
    if (res.ok) {
      await load();
      setShowCreate(false);
      setNewName('');
    }
  };

  const deleteProfile = async (id: string) => {
    if (metas.length <= 1) return;
    if (!confirm('Delete this profile? This cannot be undone.')) return;
    const res = await sendRuntime({ type: 'DELETE_PROFILE', id } as any);
    if (res.ok) await load();
  };

  if (metas.length === 0) return null;

  const activeName = metas.find(m => m.id === activeId)?.name || 'Select Profile';

  return (
    <div style={{ position: 'relative' }} className="popup-profile-row">
      <button
        className="popup-profile-btn"
        onClick={() => setShowMenu(!showMenu)}
        style={{ marginRight: embedded ? 0 : undefined }}
      >
        <span className="popup-profile-dot" />
        <span style={{ flex: 1, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {activeName}
        </span>
        <svg className="popup-profile-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {showMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 998 }} onClick={() => setShowMenu(false)} />
          <div className="popup-profile-dropdown">
            {metas.map((m) => (
              <button
                key={m.id}
                className={`popup-profile-dropdown-item ${m.id === activeId ? 'active' : ''}`}
                onClick={() => switchProfile(m.id)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <IconPerson />
                  {m.name}
                </span>
                {metas.length > 1 && m.id !== activeId && (
                  <span
                    className="del-btn"
                    role="button"
                    aria-label="Delete profile"
                    onClick={(e) => { e.stopPropagation(); deleteProfile(m.id); }}
                  >
                    <IconTrash />
                  </span>
                )}
              </button>
            ))}

            <hr className="popup-profile-dropdown-divider" />

            {!showCreate ? (
              <button
                className="popup-profile-dropdown-item"
                onClick={() => setShowCreate(true)}
                style={{ color: '#C4704B', fontWeight: 600 }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <IconPlus /> New Profile
                </span>
              </button>
            ) : (
              <div className="popup-profile-create-row">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Profile name"
                  autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter') createProfile(); if (e.key === 'Escape') setShowCreate(false); }}
                />
                <button className="popup-profile-create-ok" onClick={createProfile}>Create</button>
                <button className="popup-profile-create-cancel" onClick={() => setShowCreate(false)}>Cancel</button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}