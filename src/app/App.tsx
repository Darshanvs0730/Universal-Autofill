import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { siteCopy } from '../content/siteCopy';
import { Popup } from '../extension/popup';
import { ReviewPanel } from '../extension/review';
import { SettingsPanel } from '../extension/settings';
import { getProfile, saveProfile, createEmptyProfile } from '../storage';
import type { ProfileRecord } from '../shared/types';
import './App.css';
import '../extension/ui.css';

function Chip({ children }: { children: ReactNode }) {
  return <span className="chip">{children}</span>;
}

function Button({ children, variant = 'primary', onClick }: { children: ReactNode; variant?: 'primary' | 'secondary'; onClick?: () => void }) {
  return <button className={`btn ${variant}`} onClick={onClick}>{children}</button>;
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`.trim()}>{children}</section>;
}

function Field({
  label,
  value,
  confidence,
  tone = 'good',
  spanFull = false,
}: {
  label: string;
  value: string;
  confidence: string;
  tone?: 'good' | 'warn';
  spanFull?: boolean;
}) {
  return (
    <div className={`field ${tone} ${spanFull ? 'span-full' : ''}`.trim()}>
      <div className={`confidence-pill ${tone}`}>{confidence}</div>
      <div className="field-label">{label}</div>
      <div className="field-value">{value}</div>
    </div>
  );
}

function SectionBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="content-section">
      <h2>{title}</h2>
      <div className="content-section-body">{children}</div>
    </section>
  );
}

function InputRow({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: string; onChange?: (val: string) => void }) {
  return (
    <label className="input-row">
      <span>{label}</span>
      <input placeholder={placeholder} value={value || ''} onChange={(e) => onChange?.(e.target.value)} />
    </label>
  );
}

export default function App() {
  const [profile, setProfile] = useState<ProfileRecord>(createEmptyProfile());
  const [isSaved, setIsSaved] = useState(false);
  // PROFILE BUG FIX: block saves until the stored profile has been hydrated, so a
  // pre-load save can never persist the empty skeleton over the user's real data.
  const profileLoadedRef = useRef(false);

  useEffect(() => {
    getProfile().then((p) => {
      if (p) setProfile(p);
      profileLoadedRef.current = true;
    });
  }, []);

  const handleSave = async () => {
    if (!profileLoadedRef.current) return;
    await saveProfile(profile);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const updateProfile = (key: keyof ProfileRecord, value: string) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">◫</div>
          <div>
            <div className="brand-name">Universal Autofill</div>
            <div className="brand-sub">Manual-trigger, local-first, confidence-based</div>
          </div>
        </div>
        <nav className="topnav">
          <Chip>Website</Chip>
          <Chip>Extension</Chip>
          <Chip>Review</Chip>
        </nav>
      </header>

      <main className="hero-grid">
        <section className="hero panel">
          <span className="eyebrow">{siteCopy.hero.eyebrow}</span>
          <h1>{siteCopy.hero.title}</h1>
          <p className="hero-copy">{siteCopy.hero.subtitle}</p>

          <div className="cta-row">
            <Button onClick={() => document.getElementById('onboarding-flow')?.scrollIntoView({ behavior: 'smooth' })}>Get Started</Button>
            <Button variant="secondary" onClick={() => document.getElementById('onboarding-flow')?.scrollIntoView({ behavior: 'smooth' })}>See How It Works</Button>
          </div>

          <div className="trust-row">
            <Chip>Manual trigger only</Chip>
            <Chip>No auto-submit</Chip>
            <Chip>Local-first profile</Chip>
            <Chip>Confidence-gated fill</Chip>
          </div>

          <div className="mock-form panel-soft">
            <div className="mock-head">
              <div>
                <div className="mock-title">EffiGov</div>
                <div className="mock-subtitle">Software Engineer Intern (Fall 2026)</div>
              </div>
              <div className="status-badge">Autofill ready</div>
            </div>

            <div className="form-grid">
              <Field label="First Name" value={profile.fullName?.split(' ')[0] || '—'} confidence="99%" />
              <Field label="Last Name" value={profile.fullName?.split(' ').slice(1).join(' ') || '—'} confidence="99%" />
              <Field label="Email Address" value={profile.email || '—'} confidence="99%" />
              <Field label="LinkedIn URL" value={profile.linkedin || '—'} confidence="99%" />
              <Field label="Current Location" value={profile.currentLocation || '—'} confidence="78%" tone="warn" />
              <Field label="Visa Sponsorship" value={profile.visaStatus || 'No'} confidence="72%" tone="warn" />
              <Field label="Why do you want to work here?" value="I’m excited about the opportunity to..." confidence="99%" spanFull />
            </div>
          </div>
        </section>

        <aside className="stack">
          <Card className="popup-card">
            <Popup />
          </Card>

          <Card className="review-card">
            <ReviewPanel />
          </Card>

          <Card className="pricing-card">
            <h2>Pricing Layout</h2>
            <div className="pricing-grid">
              <div className="plan">
                <div className="plan-name">Free</div>
                <div className="plan-price">$0</div>
                <ul>
                  <li>Same detection engine</li>
                  <li>Same autofill accuracy</li>
                  <li>Limited uses</li>
                  <li>Manual trigger only</li>
                </ul>
              </div>
              <div className="plan plan-pro">
                <div className="plan-name">Pro</div>
                <div className="plan-price">$12</div>
                <ul>
                  <li>Unlimited autofills</li>
                  <li>Multi-profile support</li>
                  <li>Answer memory</li>
                  <li>Sync across devices</li>
                </ul>
              </div>
            </div>
          </Card>

          <Card className="settings-card">
            <SettingsPanel />
          </Card>
        </aside>
      </main>

      <section id="onboarding-flow" className="website-flow panel content-shell">
        <SectionBlock title="Website onboarding flow">
          <div className="flow-grid">
            <div className="flow-card">
              <strong>1. Create account</strong>
              <p>Keep signup minimal and immediate.</p>
            </div>
            <div className="flow-card">
              <strong>2. Build profile</strong>
              <p>Fill the master profile once.</p>
            </div>
            <div className="flow-card">
              <strong>3. Import resume</strong>
              <p>Review extracted data and correct it.</p>
            </div>
            <div className="flow-card">
              <strong>4. Install extension</strong>
              <p>Connect the desktop extension to the profile.</p>
            </div>
          </div>
        </SectionBlock>

        <SectionBlock title="Profile setup screens">
          <div className="profile-grid">
            <div className="profile-card">
              <h3>Personal</h3>
              <InputRow label="Full name" placeholder="Enter your full name" value={profile.fullName} onChange={(val) => updateProfile('fullName', val)} />
              <InputRow label="Email address" placeholder="Enter your email address" value={profile.email} onChange={(val) => updateProfile('email', val)} />
              <InputRow label="Phone number" placeholder="Enter your phone number" value={profile.phone} onChange={(val) => updateProfile('phone', val)} />
            </div>
            <div className="profile-card">
              <h3>Links and location</h3>
              <InputRow label="LinkedIn" placeholder="Paste your LinkedIn URL" value={profile.linkedin} onChange={(val) => updateProfile('linkedin', val)} />
              <InputRow label="GitHub" placeholder="Paste your GitHub URL" value={profile.github} onChange={(val) => updateProfile('github', val)} />
              <InputRow label="Current location" placeholder="Enter your current location" value={profile.currentLocation} onChange={(val) => updateProfile('currentLocation', val)} />
            </div>
            <div className="profile-card">
              <h3>Work preferences</h3>
              <InputRow label="Salary" placeholder="Enter your expected salary" value={profile.salaryExpectation} onChange={(val) => updateProfile('salaryExpectation', val)} />
              <InputRow label="Notice period" placeholder="Enter your notice period" value={profile.noticePeriod} onChange={(val) => updateProfile('noticePeriod', val)} />
              <InputRow label="Work mode" placeholder="Remote, hybrid, onsite" value={profile.workMode} onChange={(val) => updateProfile('workMode', val)} />
            </div>
            <div className="profile-card">
              <h3>Resume and answers</h3>
              <div className="upload-box">Drop resume PDF here or click to import</div>
              <div className="mini-note">Use this to seed fields and custom answers.</div>
            </div>
          </div>
          <div style={{ marginTop: '2rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button onClick={handleSave}>Save Profile</Button>
            {isSaved && <span style={{ color: 'var(--color-primary-main)' }}>✓ Profile saved successfully</span>}
          </div>
        </SectionBlock>
      </section>

      <section className="website-flow panel content-shell">
        <SectionBlock title="Extension usage flow">
          <div className="flow-grid">
            <div className="flow-card">
              <strong>Open any form</strong>
              <p>Job applications, Google Forms, Microsoft Forms, custom pages.</p>
            </div>
            <div className="flow-card">
              <strong>Click Autofill</strong>
              <p>Manual trigger only. No background scanning.</p>
            </div>
            <div className="flow-card">
              <strong>Review confidence</strong>
              <p>Auto-fill only when confidence is high.</p>
            </div>
            <div className="flow-card">
              <strong>Submit manually</strong>
              <p>User stays in control until the very end.</p>
            </div>
          </div>
        </SectionBlock>

        <SectionBlock title="Product states">
          <div className="flow-grid states-grid">
            <div className="flow-card state-good">
              <strong>High confidence</strong>
              <p>Filled automatically and highlighted subtly.</p>
            </div>
            <div className="flow-card state-warn">
              <strong>Medium confidence</strong>
              <p>Filled and marked for review.</p>
            </div>
            <div className="flow-card state-muted">
              <strong>Low confidence</strong>
              <p>Skipped entirely to avoid mistakes.</p>
            </div>
            <div className="flow-card state-muted">
              <strong>Corrections</strong>
              <p>Saved locally to improve the next run.</p>
            </div>
          </div>
        </SectionBlock>
      </section>
    </div>
  );
}
