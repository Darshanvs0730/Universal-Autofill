import { useState, useEffect, useRef } from 'react';
import { clearProfile, clearSessions, getProfile, saveProfile, createEmptyProfile } from '../storage';
import type { ProfileRecord } from '../shared/types';
import { scrubProfileSecrets } from '../shared/types';

/* ── Shared input styles using design system tokens ───────── */
const inputStyles: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: '#fff',
  color: 'var(--text)',
  fontSize: '14px',
  fontWeight: 500,
  outline: 'none',
  width: '100%',
  transition: 'border-color 0.15s, box-shadow 0.15s',
};

const labelStyles: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 600,
  color: 'var(--muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};

function handleFocus(e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) {
  e.currentTarget.style.borderColor = 'var(--accent)';
  e.currentTarget.style.boxShadow = '0 0 0 3px var(--accent-subtle)';
}

function handleBlur(e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) {
  e.currentTarget.style.borderColor = 'var(--border)';
  e.currentTarget.style.boxShadow = 'none';
}

function InputRow({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: string; onChange?: (val: string) => void }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '14px' }}>
      <span style={labelStyles}>{label}</span>
      <input
        placeholder={placeholder}
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        style={inputStyles}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    </label>
  );
}

function SelectRow({ label, options, value, onChange }: { label: string; options: string[]; value?: string; onChange?: (val: string) => void }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '14px' }}>
      <span style={labelStyles}>{label}</span>
      <select
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        style={{
          ...inputStyles,
          appearance: 'none',
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%235A6577' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right 12px center',
        }}
        onFocus={handleFocus}
        onBlur={handleBlur}
      >
        <option value="">Select…</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </label>
  );
}

/* ── Section Card ─────────────────────────────────────────── */
const sectionStyle: React.CSSProperties = {
  background: 'var(--surface)',
  padding: '16px',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--border)',
  marginBottom: '16px',
};

const sectionTitle: React.CSSProperties = {
  marginBottom: '14px',
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--text)',
  letterSpacing: '-0.01em',
};

const entryBlock: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '12px',
  padding: '14px',
  background: 'var(--bg)',
  borderRadius: 'var(--radius-md)',
  marginBottom: '12px',
};

export function SettingsPanel() {
  const [cleared, setCleared] = useState(false);
  const [profile, setProfile] = useState<ProfileRecord>(createEmptyProfile());
  const [isSaved, setIsSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<'personal' | 'contact' | 'work' | 'education' | 'advanced'>('personal');
  const [developerMode, setDeveloperMode] = useState(false);
  // PROFILE BUG FIX: the saved profile loads ASYNCHRONOUSLY. Before it lands, `profile`
  // holds only the empty skeleton. Saving during that window (or unguarded effects
  // firing on mount) wrote the skeleton over the real saved profile. Until hydration
  // completes, saves are blocked and the loaded values always re-seed state.
  const profileLoadedRef = useRef(false);

  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get('developerMode', (res) => {
        setDeveloperMode(!!res.developerMode);
      });
    }
    getProfile().then((p) => {
      // Always seed from storage — even an empty profile means "loaded".
      if (p) setProfile(p);
      profileLoadedRef.current = true;
    });
  }, []);

  const handleSaveProfile = async () => {
    if (!profileLoadedRef.current) return; // never persist pre-load state
    await saveProfile(profile);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const updateProfile = (key: keyof ProfileRecord, value: string) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const updateArray = (key: 'employmentHistory' | 'educationHistory', index: number, field: string, value: string) => {
    setProfile((prev) => {
      const arr = [...(prev[key] || [])];
      if (!arr[index]) arr[index] = {} as any;
      (arr[index] as any)[field] = value;
      return { ...prev, [key]: arr };
    });
  };

  const addArrayItem = (key: 'employmentHistory' | 'educationHistory') => {
    setProfile((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), {} as any],
    }));
  };

  const removeArrayItem = (key: 'employmentHistory' | 'educationHistory', index: number) => {
    setProfile((prev) => {
      const arr = [...(prev[key] || [])];
      arr.splice(index, 1);
      return { ...prev, [key]: arr };
    });
  };

  const handleClearProfile = async () => {
    await clearProfile();
    setProfile(createEmptyProfile());
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
  };

  const handleClearSessions = async () => {
    await clearSessions();
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
  };

  const TabBtn = ({ id, label }: { id: any; label: string }) => (
    <button
      onClick={() => setActiveTab(id)}
      style={{
        padding: '8px 14px',
        background: activeTab === id ? 'var(--accent-subtle)' : 'transparent',
        color: activeTab === id ? 'var(--accent)' : 'var(--muted)',
        border: 'none',
        borderBottom: activeTab === id ? '2px solid var(--accent)' : '2px solid transparent',
        cursor: 'pointer',
        fontWeight: activeTab === id ? 600 : 500,
        fontSize: '13px',
        transition: 'all 0.15s ease',
        borderRadius: '6px 6px 0 0',
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="settings-root" style={{ maxWidth: 780, margin: '0 auto' }}>
      <div style={{ marginBottom: '20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: '4px' }}>
        <TabBtn id="personal" label="Personal" />
        <TabBtn id="contact" label="Contact & Links" />
        <TabBtn id="work" label="Work Experience" />
        <TabBtn id="education" label="Education" />
        <TabBtn id="advanced" label="Advanced" />
      </div>

      <div>
        {/* ── Personal ──────────────────────────────────── */}
        {activeTab === 'personal' && (
          <div style={sectionStyle}>
            <h4 style={sectionTitle}>Identity</h4>
            <InputRow label="Full name" placeholder="" value={profile.fullName} onChange={(val) => updateProfile('fullName', val)} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <InputRow label="First name" placeholder="" value={profile.firstName} onChange={(val) => updateProfile('firstName', val)} />
              <InputRow label="Last name" placeholder="" value={profile.lastName} onChange={(val) => updateProfile('lastName', val)} />
            </div>
            <InputRow label="Preferred name" placeholder="" value={profile.preferredName} onChange={(val) => updateProfile('preferredName', val)} />

            <h4 style={{ ...sectionTitle, marginTop: '8px' }}>Details</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <SelectRow label="Title" options={['Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.']} value={profile.title} onChange={(val) => updateProfile('title', val)} />
              <SelectRow label="Gender" options={['Male', 'Female', 'Non-binary', 'Prefer not to say']} value={profile.gender} onChange={(val) => updateProfile('gender', val)} />
            </div>

            <h4 style={{ ...sectionTitle, marginTop: '8px' }}>Authorization</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <SelectRow label="Eligible to work" options={['Yes', 'No']} value={profile.workAuthorization} onChange={(val) => updateProfile('workAuthorization', val)} />
              <SelectRow label="Requires Visa Sponsorship" options={['Yes', 'No']} value={profile.visaStatus} onChange={(val) => updateProfile('visaStatus', val)} />
            </div>
          </div>
        )}

        {/* ── Contact & Links ───────────────────────────── */}
        {activeTab === 'contact' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={sectionStyle}>
                <h4 style={sectionTitle}>Contact</h4>
                <InputRow label="Email address" placeholder="you@example.com" value={profile.email} onChange={(val) => updateProfile('email', val)} />
                <InputRow label="Phone number" placeholder="+1 234 567 8900" value={profile.phone} onChange={(val) => updateProfile('phone', val)} />
                <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.5, margin: '4px 0 0' }}>
                  Communication, legal, and diversity questions are always kept for your review. Universal Autofill never accepts them automatically.
                </p>
              </div>
              <div style={sectionStyle}>
                <h4 style={sectionTitle}>Links</h4>
                <InputRow label="LinkedIn" placeholder="linkedin.com/in/you" value={profile.linkedin} onChange={(val) => updateProfile('linkedin', val)} />
                <InputRow label="GitHub" placeholder="github.com/you" value={profile.github} onChange={(val) => updateProfile('github', val)} />
                <InputRow label="Portfolio" placeholder="yoursite.com" value={profile.portfolio} onChange={(val) => updateProfile('portfolio', val)} />
                <InputRow label="Resume URL" placeholder="" value={profile.resumeUrl} onChange={(val) => updateProfile('resumeUrl', val)} />
                <InputRow label="Twitter" placeholder="" value={profile.twitter} onChange={(val) => updateProfile('twitter', val)} />
                <InputRow label="StackOverflow" placeholder="" value={profile.stackoverflow} onChange={(val) => updateProfile('stackoverflow', val)} />
              </div>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={sectionStyle}>
                <h4 style={sectionTitle}>Address</h4>
                <InputRow label="Address Line 1" placeholder="" value={profile.addressLine1} onChange={(val) => updateProfile('addressLine1', val)} />
                <InputRow label="Address Line 2" placeholder="" value={profile.addressLine2} onChange={(val) => updateProfile('addressLine2', val)} />
                <InputRow label="Address Line 3" placeholder="" value={profile.addressLine3} onChange={(val) => updateProfile('addressLine3', val)} />
                <InputRow label="City / Town" placeholder="" value={profile.currentLocation} onChange={(val) => updateProfile('currentLocation', val)} />
                <InputRow label="State / Province" placeholder="" value={profile.state} onChange={(val) => updateProfile('state', val)} />
                <InputRow label="PIN / ZIP Code" placeholder="" value={profile.pinCode} onChange={(val) => updateProfile('pinCode', val)} />
                <InputRow label="Country" placeholder="" value={profile.country} onChange={(val) => updateProfile('country', val)} />
              </div>
            </div>
          </div>
        )}

        {/* ── Work Experience ───────────────────────────── */}
        {activeTab === 'work' && (
          <div>
            <div style={sectionStyle}>
              <h4 style={sectionTitle}>General</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <InputRow label="Years of experience" placeholder="e.g. 3" value={profile.yearsOfExperience} onChange={(val) => updateProfile('yearsOfExperience', val)} />
                <SelectRow label="Experience level" options={['Fresher', 'Junior', 'Mid', 'Senior', 'Lead']} value={profile.experienceLevel} onChange={(val) => updateProfile('experienceLevel', val)} />
              </div>
            </div>

            <div style={sectionStyle}>
              <h4 style={sectionTitle}>Preferences</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <InputRow label="Salary expectation" placeholder="e.g. 100000" value={profile.salaryExpectation} onChange={(val) => updateProfile('salaryExpectation', val)} />
                <InputRow label="Notice period" placeholder="e.g. 2 weeks" value={profile.noticePeriod} onChange={(val) => updateProfile('noticePeriod', val)} />
                <SelectRow label="Work mode" options={['Remote', 'Hybrid', 'On-site']} value={profile.workMode} onChange={(val) => updateProfile('workMode', val)} />
              </div>
            </div>

            <div style={sectionStyle}>
              {(profile.employmentHistory || [{} as any]).map((entry: any, index: number) => (
                <div key={index} style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <h4 style={{ ...sectionTitle, marginBottom: 0 }}>Experience</h4>
                    {index > 0 && (
                      <button 
                        onClick={() => removeArrayItem('employmentHistory', index)}
                        style={{ color: 'var(--danger)', fontSize: '12px', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div style={entryBlock}>
                    <InputRow label="Company" placeholder="e.g. Google" value={entry?.employer} onChange={(val) => updateArray('employmentHistory', index, 'employer', val)} />
                    <InputRow label="Job title" placeholder="e.g. Engineer" value={entry?.jobTitle} onChange={(val) => updateArray('employmentHistory', index, 'jobTitle', val)} />
                    <InputRow label="Start date" placeholder="MM/YYYY" value={entry?.startDate} onChange={(val) => updateArray('employmentHistory', index, 'startDate', val)} />
                    <InputRow label="End date" placeholder="MM/YYYY or Present" value={entry?.endDate} onChange={(val) => updateArray('employmentHistory', index, 'endDate', val)} />
                    <div style={{ gridColumn: '1 / -1' }}>
                      <InputRow label="Summary" placeholder="Describe your responsibilities" value={entry?.description} onChange={(val) => updateArray('employmentHistory', index, 'description', val)} />
                    </div>
                  </div>
                </div>
              ))}
              <button 
                onClick={() => addArrayItem('employmentHistory')}
                className="popup-btn secondary" 
                style={{ width: 'auto', padding: '6px 12px', fontSize: '12px', marginTop: '4px' }}
              >
                + Add another experience
              </button>
            </div>
          </div>
        )}

        {/* ── Education ─────────────────────────────────── */}
        {activeTab === 'education' && (
          <div>
            <div style={{ ...sectionStyle, marginBottom: '24px' }}>
              <h4 style={sectionTitle}>General Education</h4>
              <InputRow label="Highest Qualification" placeholder="e.g. Bachelors" value={profile.highestQualification} onChange={(val) => updateProfile('highestQualification', val)} />
              <InputRow label="10th Marks (%)" placeholder="e.g. 90%" value={profile.tenthMarks} onChange={(val) => updateProfile('tenthMarks', val)} />
              <InputRow label="12th Marks (%)" placeholder="e.g. 85%" value={profile.twelfthMarks} onChange={(val) => updateProfile('twelfthMarks', val)} />
            </div>
            
            <div style={sectionStyle}>
              {(profile.educationHistory || [{} as any]).map((entry: any, index: number) => (
                <div key={index} style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <h4 style={{ ...sectionTitle, marginBottom: 0 }}>Education</h4>
                    {index > 0 && (
                      <button 
                        onClick={() => removeArrayItem('educationHistory', index)}
                        style={{ color: 'var(--danger)', fontSize: '12px', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div style={entryBlock}>
                    <InputRow label="Institution" placeholder="" value={entry?.college} onChange={(val) => updateArray('educationHistory', index, 'college', val)} />
                    <InputRow label="Degree" placeholder="" value={entry?.degree} onChange={(val) => updateArray('educationHistory', index, 'degree', val)} />
                    <InputRow label="Field of study" placeholder="" value={entry?.fieldOfStudy} onChange={(val) => updateArray('educationHistory', index, 'fieldOfStudy', val)} />
                    <InputRow label="GPA" placeholder="e.g. 8.5" value={entry?.gpa} onChange={(val) => updateArray('educationHistory', index, 'gpa', val)} />
                    <InputRow label="Percentage" placeholder="e.g. 85%" value={entry?.percentage} onChange={(val) => updateArray('educationHistory', index, 'percentage', val)} />
                    <InputRow label="Graduation year" placeholder="" value={entry?.graduationYear} onChange={(val) => updateArray('educationHistory', index, 'graduationYear', val)} />
                    <InputRow label="Start date" placeholder="MM/YYYY" value={entry?.startDate} onChange={(val) => updateArray('educationHistory', index, 'startDate', val)} />
                    <InputRow label="End date" placeholder="MM/YYYY" value={entry?.endDate} onChange={(val) => updateArray('educationHistory', index, 'endDate', val)} />
                  </div>
                </div>
              ))}
              <button 
                onClick={() => addArrayItem('educationHistory')}
                className="popup-btn secondary" 
                style={{ width: 'auto', padding: '6px 12px', fontSize: '12px', marginTop: '4px' }}
              >
                + Add another education
              </button>
            </div>
          </div>
        )}

        {/* ── Save button (all tabs except advanced) ─── */}
        {activeTab !== 'advanced' && (
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '8px' }}>
            <button className="popup-btn primary" onClick={() => void handleSaveProfile()} style={{ padding: '10px 24px', width: 'auto' }}>Save Profile</button>
            {isSaved && <span style={{ color: 'var(--success)', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>✓ Saved</span>}
          </div>
        )}

        {/* ── Advanced ──────────────────────────────────── */}
        {activeTab === 'advanced' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            {/* Developer Mode */}
            <div style={sectionStyle}>
              <h4 style={sectionTitle}>Developer Mode</h4>
              <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 12px 0' }}>
                Enable advanced observability tools for the autofill engine.
              </p>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={developerMode}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setDeveloperMode(val);
                    if (typeof chrome !== 'undefined' && chrome.storage) {
                      chrome.storage.local.set({ developerMode: val });
                    }
                  }}
                />
                <span style={{ fontSize: '14px', color: 'var(--text)', fontWeight: 500 }}>Enable Pipeline Inspector</span>
              </label>
            </div>

            {/* Privacy */}
            <div style={sectionStyle}>
              <h4 style={sectionTitle}>Privacy</h4>
              <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.6, margin: 0 }}>
                Your profile is stored <strong>locally on this device</strong>. No data is sent to any server. No account required.
              </p>
            </div>

            {/* Data Management */}
            <div style={sectionStyle}>
              <h4 style={sectionTitle}>Data Management</h4>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <button className="popup-btn secondary" style={{ width: 'auto', padding: '8px 16px', fontSize: '13px' }} onClick={() => {
                  // SECURITY: strip machine credentials before export — an exported JSON file must
                  // never carry an embedded API key (see scrubProfileSecrets / PROFILE_SECRET_FIELDS).
                  const data = JSON.stringify(scrubProfileSecrets(profile), null, 2);
                  const blob = new Blob([data], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'autofill_profile.json';
                  a.click();
                  URL.revokeObjectURL(url);
                }}>Export Profile</button>
                <button className="popup-btn secondary" style={{ width: 'auto', padding: '8px 16px', fontSize: '13px' }} onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'application/json';
                  input.onchange = (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        try {
                          const json = JSON.parse(ev.target?.result as string);
                          if (json && typeof json === 'object') {
                            // SECURITY: importing a foreign profile file must not smuggle machine
                            // credentials into this profile — scrub before merging.
                            const merged = { ...profile, ...scrubProfileSecrets(json) };
                            setProfile(merged);
                            saveProfile(merged).then(() => {
                              setIsSaved(true);
                              setTimeout(() => setIsSaved(false), 3000);
                              alert('Profile imported successfully!');
                            });
                          }
                        } catch (err) {
                          alert('Invalid profile JSON');
                        }
                      };
                      reader.readAsText(file);
                    }
                  };
                  input.click();
                }}>Import Profile</button>
              </div>
            </div>

            {/* Danger Zone */}
            <div style={{ ...sectionStyle, borderColor: 'rgba(220, 38, 38, 0.2)' }}>
              <h4 style={{ ...sectionTitle, color: 'var(--danger)' }}>Danger Zone</h4>
              <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '12px', margin: '0 0 12px' }}>These actions are irreversible.</p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="popup-btn danger" style={{ width: 'auto', padding: '8px 16px', fontSize: '13px' }} onClick={() => {
                  if (confirm('Are you sure you want to clear your profile? This cannot be undone.')) {
                    // PROFILE BUG FIX: the old handler removed chrome.storage.local['autofill_profile'] —
                    // a key that was never the real profile store (profiles live encrypted in
                    // IndexedDB under 'profile'). It silently did nothing AND skipped the state
                    // reset. Route through the single storage-layer clear instead.
                    void handleClearProfile();
                  }
                }}>Clear Profile</button>
                <button className="popup-btn danger" style={{ width: 'auto', padding: '8px 16px', fontSize: '13px' }} onClick={() => void handleClearSessions()}>Clear Sessions</button>
                {cleared && <span style={{ color: 'var(--success)', fontSize: '12px', fontWeight: 600 }}>✓ Cleared</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
