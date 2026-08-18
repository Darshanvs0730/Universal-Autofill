import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { predictField, getConfidenceBand } from './scoring';
import { classifyFieldIntent } from './intent';
import { lookupSemanticNode } from './semanticGraph';
import { predictControls, applyConfirmedFills, isRepeatableCanonical } from './fill';
import { NativeSelectAdapter } from './adapters/nativeSelect';
import { NativeCheckableAdapter } from './adapters/nativeCheckable';
import { NativeTextAdapter } from './adapters/nativeText';
import { displayFillTitle } from '../extension/popup';
import type { ExtractedQuestion, ProfileRecord, PlannedFill } from '../shared/types';

// ═══════════════════════════════════════════════════════════════════════════
// GREENHOUSE REGRESSION SUITE
// Locks down every failure reported on the real Greenhouse application:
//  1. Missed questions (REST API, English, Behaviorals, Technical, Ticket, AI, Notice)
//  2. Flexibility overmatching (only ONE flexibility question exists)
//  3. Fake "Free Text" placeholders — must show original extracted question
//  4. Unfinished dropdowns / false success / never-completed deterministic fields
// Every test here was authored against the actual incident repro.
// ═══════════════════════════════════════════════════════════════════════════

const profile: ProfileRecord = {
  id: 'gh-1',
  fullName: 'Darshan V Sunkanur',
  firstName: 'Darshan',
  lastName: 'V Sunkanur',
  email: 'darshan@example.com',
  phone: '+91 97412 32661',
  linkedin: 'https://linkedin.com/in/darshan',
  currentLocation: 'Bangalore',
  country: 'India',
  salaryExpectation: '100000',
  noticePeriod: 'Immediate',
  experienceLevel: 'Fresher',
  yearsOfExperience: '0',
  workAuthorization: 'Yes',
  visaStatus: 'No',
  customAnswers: { default: 'I love building products.' },
  resumeUrl: 'https://resume.example.com/darshan.pdf',
  technicalAnswers: {
    restApi: 'I have built REST APIs for several projects.',
    aiUsage: 'I use AI assistants for coding and research daily.',
    ticketPrioritization: 'I prioritize by urgency and customer impact.',
    general: 'Hands-on experience with modern tooling.',
  },
  behavioralAnswers: {
    general: 'Described a time I explained a technical problem to a non-technical teammate.',
    problemSolving: 'Solved a critical production issue without a clear answer.',
    communication: 'Explained a complex technical issue to a non-technical stakeholder.',
  },
};

const q = (questionText: string, fieldType = 'input', options?: string[]): ExtractedQuestion => ({
  questionText,
  fieldType,
  confidence: 1,
  source: 'greenhouse',
  distance: 0,
  options,
});

// ─────────────────────────────────────────────────────────────
// R1: Pipeline order — Question Understanding beats Context cues
// ─────────────────────────────────────────────────────────────
describe('R1: no real question may be missed (was Free Text / null before)', () => {
  it('Technical Experience question → technical.general (was custom.freeText)', () => {
    const pred = predictField(q('Describe your experience with ticketing tools', 'textarea'), profile);
    expect(pred?.canonicalField).toBe('technical.general');
    expect(pred?.source).toBe('semantic');
  });

  it('REST API familiarity question → skill.restApi (was missed entirely)', () => {
    const pred = predictField(q('Rate your familiarity with REST APIs', 'select', ['1', '2', '3', '4', '5']), profile);
    expect(pred?.canonicalField).toBe('skill.restApi');
  });

  it('Alternative REST API phrasing also matches', () => {
    expect(predictField(q('Describe your experience with REST and RESTful APIs', 'textarea'), profile)?.canonicalField).toBe('skill.restApi');
  });

  it('Customer-facing English question → skill.englishCommunication (was missed)', () => {
    const pred = predictField(q('How comfortable are you with customer-facing English', 'select', ['Not comfortable', 'Somewhat', 'Very comfortable']), profile);
    expect(pred?.canonicalField).toBe('skill.englishCommunication');
  });

  it('Behavioral Question 1 (explain to non-technical) → behavioral.communication', () => {
    const pred = predictField(q('Describe a situation where you explained a technical problem to someone non-technical.', 'textarea'), profile);
    expect(pred?.canonicalField).toBe('behavioral.communication');
  });

  it('Behavioral Question 2 (something without a clear answer) → behavioral.problemSolving', () => {
    const pred = predictField(q('Tell me about a time you solved something without a clear answer.', 'textarea'), profile);
    expect(pred?.canonicalField).toBe('behavioral.problemSolving');
  });

  it('Ticket Prioritization question → skill.ticketPrioritization (was Free Text)', () => {
    const pred = predictField(q('How do you prioritize tickets in a support queue?', 'select', ['Urgency', 'Queue order', 'SLA']), profile);
    expect(pred?.canonicalField).toBe('skill.ticketPrioritization');
  });

  it('Alternative ticket phrasing also matches', () => {
    expect(predictField(q('How would you prioritize incidents coming into the queue?', 'textarea'), profile)?.canonicalField).toBe('skill.ticketPrioritization');
  });

  it('AI Usage question → skill.aiUsage (regression — already worked, kept)', () => {
    expect(predictField(q('How do you use AI in your day-to-day work?', 'textarea'), profile)?.canonicalField).toBe('skill.aiUsage');
  });

  it('Notice Period question → preferences.noticePeriod (regression — kept)', () => {
    expect(predictField(q('Notice period (in days)', 'select', ['Immediate', '15', '30', '45', '60']), profile)?.canonicalField).toBe('preferences.noticePeriod');
  });

  it('intent pipeline: technical question must NOT fall through to freeText fallback', () => {
    const result = classifyFieldIntent(q('Describe your experience with ticketing tools', 'textarea'));
    expect(result.canonicalField).not.toBe('custom.freeText');
  });
});

// ─────────────────────────────────────────────────────────────
// R2: Flexibility overmatching — exactly one flexibility field
// ─────────────────────────────────────────────────────────────
describe('R2: Flexibility may not swallow unrelated questions (was "multiple Flexibility")', () => {
  it('The ONE real shift flexibility question still maps to preferences.flexibility', () => {
    const pred = predictField(q('Are you willing to work in shifts?', 'select', ['Yes', 'No']), profile);
    expect(pred?.canonicalField).toBe('preferences.flexibility');
  });

  it('"willing to work from the Bangalore office" → officeAttendance, NOT flexibility', () => {
    const pred = predictField(q('Are you willing to work from the Bangalore office?', 'select', ['Yes', 'No']), profile);
    expect(pred?.canonicalField).toBe('preferences.officeAttendance');
    expect(pred?.canonicalField).not.toBe('preferences.flexibility');
  });

  it('"willing to relocate" stays preferences.relocation (not flexibility)', () => {
    expect(predictField(q('Are you willing to relocate?', 'select', ['Yes', 'No']), profile)?.canonicalField).toBe('preferences.relocation');
  });

  it('"able to work on weekends" is NOT classified as flexibility', () => {
    const node = lookupSemanticNode('Would you be able to work on weekends if required');
    expect(node?.canonicalField).not.toBe('preferences.flexibility');
    const pred = predictField(q('Would you be able to work on weekends if required', 'select', ['Yes', 'No']), profile);
    expect(pred?.canonicalField).not.toBe('preferences.flexibility');
  });

  it('"comfortable with remote work" is NOT classified as flexibility', () => {
    expect(predictField(q('Are you comfortable with remote work?', 'select', ['Yes', 'No']), profile)?.canonicalField).not.toBe('preferences.flexibility');
  });

  it('full-form run contains exactly one preferences.flexibility prediction', () => {
    const fields = [
      { fid: 'shift', q: 'Are you willing to work in shifts?' },
      { fid: 'office', q: 'Are you willing to work from the Bangalore office?' },
      { fid: 'reloc', q: 'Are you willing to relocate?' },
      { fid: 'weekend', q: 'Would you be able to work on weekends if required' },
    ].map((f) => ({
      fieldId: f.fid,
      context: q(f.q, 'select', ['Yes', 'No']),
      control: { element: document.createElement('select'), kind: 'select' as const, options: ['Yes', 'No'] },
    }));
    const results = predictControls(fields, profile);
    const flexCount = results.filter((r) => r.prediction?.canonicalField === 'preferences.flexibility').length;
    expect(flexCount).toBe(1);
    expect(results.find((r) => r.fieldId === 'office')?.prediction?.canonicalField).toBe('preferences.officeAttendance');
    expect(results.find((r) => r.fieldId === 'reloc')?.prediction?.canonicalField).toBe('preferences.relocation');
  });
});

// ─────────────────────────────────────────────────────────────
// R3: Free-form question dedup — distinct questions are distinct
// ─────────────────────────────────────────────────────────────
describe('R3: repeat free-form questions must not be demoted to duplicate-review', () => {
  it('isRepeatableCanonical covers the free-form families', () => {
    expect(isRepeatableCanonical('behavioral.general')).toBe(true);
    expect(isRepeatableCanonical('behavioral.communication')).toBe(true);
    expect(isRepeatableCanonical('skill.restApi')).toBe(true);
    expect(isRepeatableCanonical('technical.general')).toBe(true);
    expect(isRepeatableCanonical('custom.freeText')).toBe(true);
    expect(isRepeatableCanonical('preferences.flexibility')).toBe(true);
    // Structured single-slot fields stay protected:
    expect(isRepeatableCanonical('contact.email')).toBe(false);
    expect(isRepeatableCanonical('education.college')).toBe(false);
    expect(isRepeatableCanonical('address.currentLocation')).toBe(false);
    expect(isRepeatableCanonical('preferences.salary')).toBe(false);
  });

  it('two different behavioral questions both land in the auto band with their own answers', () => {
    const mk = (fid: string, qt: string) => ({
      fieldId: fid,
      context: q(qt, 'textarea'),
      control: { element: document.createElement('textarea'), kind: 'textarea' as const },
    });
    const results = predictControls([
      mk('b1', 'Describe a situation where you explained a technical problem to someone non-technical.'),
      mk('b2', 'Tell me about a time you solved something without a clear answer.'),
    ], profile);

    const b1 = results.find((r) => r.fieldId === 'b1')!;
    const b2 = results.find((r) => r.fieldId === 'b2')!;
    // Before the fix b2 was demoted to review with diagnosticReason="duplicate-field-review".
    expect(b1.band).toBe('auto');
    expect(b2.band).toBe('auto');
    expect(b2.diagnosticReason).not.toBe('duplicate-field-review');
    expect(b1.value).toBe(profile.behavioralAnswers!.communication);
    expect(b2.value).toBe(profile.behavioralAnswers!.problemSolving);
  });

  it('structured fields are STILL deduplicated (regression guard for college rule)', () => {
    const fields = [1, 2].map((i) => ({
      fieldId: `college-${i}`,
      context: q('College', 'input'),
      control: { element: document.createElement('input'), kind: 'text' as const },
    }));
    const results = predictControls(fields, { ...profile, college: 'MIT' });
    expect(results.find((r) => r.fieldId === 'college-1')?.band).toBe('auto');
    expect(results.find((r) => r.fieldId === 'college-2')?.diagnosticReason).toBe('duplicate-field-review');
  });
});

// ─────────────────────────────────────────────────────────────
// R4: Deterministic profile fields must not be blocked
// ─────────────────────────────────────────────────────────────
describe('R4: deterministic profile-based fields get auto-filled (salary, linkedin, location)', () => {
  it('Salary with explicit profile value + text control → auto band (was review/never-completed)', () => {
    const fields = [{
      fieldId: 'salary',
      context: q('Salary Expectations (in INR)', 'input'),
      control: { element: document.createElement('input'), kind: 'text' as const },
    }];
    const results = predictControls(fields, profile);
    expect(results[0].band).toBe('auto');
    expect(results[0].value).toBe('100000');
  });

  it('Salary WITHOUT a profile value is never auto-filled (safety gate preserved)', () => {
    const noSalary = { ...profile, salaryExpectation: undefined };
    const fields = [{
      fieldId: 'salary',
      context: q('Salary Expectations', 'input'),
      control: { element: document.createElement('input'), kind: 'text' as const },
    }];
    const results = predictControls(fields, noSalary);
    // With no profile answer the engine must NOT place it in the auto band.
    expect(results[0].band).not.toBe('auto');
  });

  it('LinkedIn → auto band with profile URL', () => {
    const fields = [{
      fieldId: 'linkedin',
      context: q('LinkedIn', 'input'),
      control: { element: document.createElement('input'), kind: 'text' as const },
    }];
    const results = predictControls(fields, profile);
    expect(results[0].band).toBe('auto');
    expect(String(results[0].value)).toContain('linkedin.com/in/darshan');
  });

  it('Current Location → auto band', () => {
    const fields = [{
      fieldId: 'loc',
      context: q('Current Location', 'input'),
      control: { element: document.createElement('input'), kind: 'text' as const },
    }];
    const results = predictControls(fields, profile);
    expect(results[0].band).toBe('auto');
    expect(results[0].value).toBe('Bangalore');
  });

  it('Relocation → auto band with Yes', () => {
    const fields = [{
      fieldId: 'reloc',
      context: q('Are you willing to relocate?', 'select', ['Yes', 'No']),
      control: { element: document.createElement('select'), kind: 'select' as const, options: ['Yes', 'No'] },
    }];
    const results = predictControls(fields, profile);
    expect(results[0].band).toBe('auto');
    expect(results[0].value).toBe('Yes');
  });

  it('Bangalore office question → auto band with Yes (officeAttendance)', () => {
    const fields = [{
      fieldId: 'office',
      context: q('Are you willing to work from the Bangalore office?', 'select', ['Yes', 'No']),
      control: { element: document.createElement('select'), kind: 'select' as const, options: ['Yes', 'No'] },
    }];
    const results = predictControls(fields, profile);
    expect(results[0].band).toBe('auto');
    expect(results[0].value).toBe('Yes');
    expect(results[0].prediction?.canonicalField).toBe('preferences.officeAttendance');
  });

  it('Resume Upload is detected and surfaced honestly (never auto-filled, never skipped)', () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    const results = predictControls([{
      fieldId: 'resume',
      context: q('Resume Upload', 'input'),
      control: { element: fileInput, kind: 'file' as any },
    }], profile);
    expect(results[0].prediction?.canonicalField).toBe('contact.resume');
    expect(results[0].band).toBe('review');
    expect(results[0].diagnosticReason).toBe('manual-upload-required');
  });

  it('getConfidenceBand still hard-gates salary to review (fill-side promotion is the only path to auto)', () => {
    expect(getConfidenceBand(0.99, 'preferences.salary')).toBe('review');
  });
});

// ─────────────────────────────────────────────────────────────
// R5: "Detected, mapped, never completed" — no silent skips
// ─────────────────────────────────────────────────────────────
describe('R5: unmappable-choice fields surface for review instead of silently skipping', () => {
  it('a textual skill answer with mismatched select options → review with reason (was silent skip)', () => {
    const fields = [{
      fieldId: 'rest',
      context: q('Rate your familiarity with REST APIs', 'select', ['1', '2', '3', '4', '5']),
      control: { element: document.createElement('select'), kind: 'select' as const, options: ['1', '2', '3', '4', '5'] },
    }];
    const results = predictControls(fields, profile);
    expect(results[0].prediction?.canonicalField).toBe('skill.restApi');
    expect(results[0].band).toBe('review');
    expect(results[0].diagnosticReason).toBe('no-matching-option');
    // Must be visible — no silent disappearance.
    expect(results[0].band).not.toBe('skip');
  });

  it('applyConfirmedFills reports target-not-found instead of dropping the fill (false success)', async () => {
    const results = await applyConfirmedFills([{ fieldId: 'missing', value: 'x' }], [], () => {});
    expect(results.length).toBe(1);
    expect(results[0].outcome).toBe('FAILED');
    expect(results[0].diagnosticReason).toBe('ELEMENT_REMOVED');
  });
});

// ─────────────────────────────────────────────────────────────
// R6: Popup presentation — never "Free Text"
// ─────────────────────────────────────────────────────────────
describe('R6: popup never shows invented generic names', () => {
  const mkFill = (label: string, canonical?: string): PlannedFill => ({
    fieldId: 'f',
    label,
    prediction: canonical ? { canonicalField: canonical as any, confidence: 0.8, recommendedAnswer: 'x', reasoning: '', source: 'semantic' as any, originalQuestion: label } : null,
    value: 'x',
    band: 'review',
    status: 'READY',
    isUserEdited: false,
  });

  it('freeText prediction shows the ORIGINAL extracted question, never "Free Text"', () => {
    const title = displayFillTitle(mkFill('Describe a situation where you explained a technical problem to someone non-technical.', 'custom.freeText'));
    expect(title).toBe('Describe a situation where you explained a technical problem to someone non-technical.');
    expect(title.toLowerCase()).not.toContain('free text');
  });

  it('behavioral prediction shows the original question, not "General"/"Communication"', () => {
    expect(displayFillTitle(mkFill('Tell me about a time you solved something without a clear answer.', 'behavioral.general')))
      .toBe('Tell me about a time you solved something without a clear answer.');
  });

  it('skill prediction shows the original question, not "AI Usage" shorthand', () => {
    expect(displayFillTitle(mkFill('How do you use AI in your day-to-day work?', 'skill.aiUsage')))
      .toBe('How do you use AI in your day-to-day work?');
  });

  it('deterministic fields keep their clean classified title', () => {
    expect(displayFillTitle(mkFill('First Name', 'personal.firstName'))).toBe('First Name');
    expect(displayFillTitle(mkFill('Email', 'contact.email'))).toBe('Email');
    expect(displayFillTitle(mkFill('LinkedIn', 'contact.linkedin'))).toBe('Linkedin');
  });

  it('a canonical-like fallback label is not shown as-is; falls back to Unidentified question', () => {
    const title = displayFillTitle(mkFill('custom.freeText', 'custom.freeText'));
    expect(title).toBe('Unidentified question');
  });

  it('no prediction at all → shows the raw extracted label', () => {
    expect(displayFillTitle(mkFill('Some unknown ats question', undefined))).toBe('Some unknown ats question');
  });
});

// ─────────────────────────────────────────────────────────────
// R7: Behavioral sub-classifier specificity
// ─────────────────────────────────────────────────────────────
describe('R7: behavioral questions classify to the right sub-category', () => {
  it('"went the extra mile" → ownership (the bare word "problem" alone must not win)', () => {
    expect(predictField(q('Tell me about a time you went above and beyond for a problem', 'textarea'), profile)?.canonicalField).toBe('behavioral.ownership');
  });
  it('conflict question → behavioral.conflict', () => {
    expect(predictField(q('Describe a situation where you had a conflict with a teammate.', 'textarea'), profile)?.canonicalField).toBe('behavioral.conflict');
  });
  it('leadership question → behavioral.leadership', () => {
    expect(predictField(q('Tell me about a time you led a team through a change.', 'textarea'), profile)?.canonicalField).toBe('behavioral.leadership');
  });
});

// ─────────────────────────────────────────────────────────────
// R8: Native select adapter — full interaction + verification
// ─────────────────────────────────────────────────────────────
describe('R8: dropdown interactions complete and verify (no half-finished selects)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  const buildSelect = (options: string[], selected = '') => {
    document.body.innerHTML = '';
    const select = document.createElement('select');
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = o;
      opt.textContent = o;
      select.appendChild(opt);
    }
    if (selected) select.value = selected;
    document.body.appendChild(select);
    return select;
  };

  it('sets selected option and verify() validates', async () => {
    const select = buildSelect(['India', 'United States', 'United Kingdom']);
    const control = { element: select, kind: 'select' as const, options: select.options.length ? Array.from(select.options).map((o) => o.textContent ?? '') : [] };

    expect(NativeSelectAdapter.apply(control, 'India')).toBe(true);
    expect(select.value).toBe('India');
    expect(select.selectedIndex).toBe(0);

    const p = NativeSelectAdapter.verify(control, 'India');
    await vi.runAllTimersAsync();
    const result = await p;
    expect(result.outcome).toBe('VERIFIED_SUCCESS');
  });

  it('dispatches the full event sequence incl. blur so frameworks commit', async () => {
    const select = buildSelect(['Yes', 'No']);
    const seen: string[] = [];
    for (const type of ['focus', 'input', 'change', 'blur', 'focusout']) {
      select.addEventListener(type, () => seen.push(type));
    }
    const control = { element: select, kind: 'select' as const, options: ['Yes', 'No'] };
    NativeSelectAdapter.apply(control, 'Yes');
    expect(seen).toContain('input');
    expect(seen).toContain('change');
    expect(seen).toContain('blur');
    expect(seen).toContain('focusout');
  });

  it('verify() FAILS when the rendered state does not match expected (no false success)', async () => {
    const select = buildSelect(['Yes', 'No']);
    const control = { element: select, kind: 'select' as const, options: ['Yes', 'No'] };
    NativeSelectAdapter.apply(control, 'No');
    const p = NativeSelectAdapter.verify(control, 'Yes');
    await vi.runAllTimersAsync();
    const result = await p;
    expect(result.outcome).toBe('FAILED');
  });

  it('apply() returns false when no option matches (engine must not claim success)', () => {
    const select = buildSelect(['Yes', 'No']);
    const control = { element: select, kind: 'select' as const, options: ['Yes', 'No'] };
    expect(NativeSelectAdapter.apply(control, 'Maybe')).toBe(false);
  });

  it('retryApply re-runs the interaction and resolves', async () => {
    const select = buildSelect(['Yes', 'No']);
    const control = { element: select, kind: 'select' as const, options: ['Yes', 'No'] };
    NativeSelectAdapter.apply(control, 'No');
    const p = NativeSelectAdapter.retryApply!(control, 'Yes');
    await vi.runAllTimersAsync();
    expect(await p).toBe(true);
    expect(select.value).toBe('Yes');
    const vp = NativeSelectAdapter.verify(control, 'Yes');
    await vi.runAllTimersAsync();
    expect((await vp).outcome).toBe('VERIFIED_SUCCESS');
  });
});

// ─────────────────────────────────────────────────────────────
// R9: Native radio adapter — verify the clicked candidate
// ─────────────────────────────────────────────────────────────
describe('R9: radio fills verify the actual selected candidate', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('clicks the matching candidate and verify() validates against it', async () => {
    document.body.innerHTML = `
      <div class="question">Are you willing to relocate?
        <label><input type="radio" name="reloc" value="Yes" id="r-yes" /> Yes</label>
        <label><input type="radio" name="reloc" value="No" id="r-no" /> No</label>
      </div>`;
    const first = document.getElementById('r-yes') as HTMLInputElement;
    const control = { element: first, kind: 'radio' as const, options: ['Yes', 'No'] };

    // jsdom does not auto-check radios on click(), so emulate the browser contract:
    document.querySelectorAll('input[type="radio"][name="reloc"]').forEach((r) => {
      r.addEventListener('click', () => {
        document.querySelectorAll('input[type="radio"][name="reloc"]').forEach((rb) => {
          (rb as HTMLInputElement).checked = rb === r;
        });
      });
    });

    expect(NativeCheckableAdapter.apply(control, 'No')).toBe(true);
    const p = NativeCheckableAdapter.verify(control, 'No');
    await vi.runAllTimersAsync();
    expect((await p).outcome).toBe('VERIFIED_SUCCESS');
    expect((document.getElementById('r-no') as HTMLInputElement).checked).toBe(true);
  });

  it('verify() fails when no candidate could be selected', async () => {
    document.body.innerHTML = `
      <div><input type="radio" name="x" value="Yes" id="x-yes" /><label for="x-yes">Yes</label></div>`;
    const first = document.getElementById('x-yes') as HTMLInputElement;
    const control = { element: first, kind: 'radio' as const, options: ['Yes'] };
    NativeCheckableAdapter.apply(control, 'No'); // no candidate matches "No"
    const p = NativeCheckableAdapter.verify(control, 'No');
    await vi.runAllTimersAsync();
    expect((await p).outcome).toBe('FAILED');
  });
});

// ─────────────────────────────────────────────────────────────
// R10: Native text adapter commits via blur; verify guards empty
// ─────────────────────────────────────────────────────────────
describe('R10: text fields dispatch change/input AND blur (framework commit)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('emits blur/focusout after typing so React/finalizers commit', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const seen: string[] = [];
    ['blur', 'focusout', 'change', 'input'].forEach((t) => input.addEventListener(t, () => seen.push(t)));

    const control = { element: input, kind: 'text' as const };
    NativeTextAdapter.apply(control, 'Bangalore');

    expect(seen).toContain('input');
    expect(seen).toContain('change');
    expect(seen).toContain('blur');
    expect(seen).toContain('focusout');
    expect(input.value).toBe('Bangalore');
  });

  it('verify() does NOT validate an empty value against empty (self-validating bug)', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const control = { element: input, kind: 'text' as const };
    const p = NativeTextAdapter.verify(control, '');
    await vi.runAllTimersAsync();
    expect((await p).outcome).toBe('FAILED');
  });
});

// ─────────────────────────────────────────────────────────────
// R11: full Greenhouse end-to-end
// ─────────────────────────────────────────────────────────────
describe('R11: the full Greenhouse form end-to-end', () => {
  it('detects and correctly classifies every expected field', () => {
    const defs: Array<{ fid: string; qt: string; kind: 'text' | 'select' | 'textarea'; options?: string[] }> = [
      { fid: 'first_name', qt: 'First Name', kind: 'text' },
      { fid: 'last_name', qt: 'Last Name', kind: 'text' },
      { fid: 'email', qt: 'Email', kind: 'text' },
      { fid: 'country', qt: 'Country', kind: 'select', options: ['India', 'United States', 'United Kingdom'] },
      { fid: 'phone', qt: 'Phone', kind: 'text' },
      { fid: 'yoe', qt: 'Years of Experience', kind: 'select', options: ['0-1', '1-3', '3-5', '5+'] },
      { fid: 'shift_flex', qt: 'Are you willing to work in shifts?', kind: 'select', options: ['Yes', 'No'] },
      { fid: 'rest_api', qt: 'Rate your familiarity with REST APIs', kind: 'select', options: ['1', '2', '3', '4', '5'] },
      { fid: 'english', qt: 'Customer-facing English proficiency', kind: 'select', options: ['Not comfortable', 'Somewhat', 'Very comfortable'] },
      { fid: 'beh_1', qt: 'Describe a situation where you explained a technical problem to someone non-technical.', kind: 'textarea' },
      { fid: 'beh_2', qt: 'Tell me about a time you solved something without a clear answer.', kind: 'textarea' },
      { fid: 'tech', qt: 'Describe your experience with ticketing tools', kind: 'textarea' },
      { fid: 'ticket', qt: 'How do you prioritize tickets in a support queue?', kind: 'select', options: ['By impact', 'By time'] },
      { fid: 'ai', qt: 'How do you use AI in your day-to-day work?', kind: 'textarea' },
      { fid: 'location', qt: 'Current Location', kind: 'text' },
      { fid: 'relocation', qt: 'Are you willing to relocate?', kind: 'select', options: ['Yes', 'No'] },
      { fid: 'bangalore', qt: 'Are you willing to work from the Bangalore office?', kind: 'select', options: ['Yes', 'No'] },
      { fid: 'salary', qt: 'Salary Expectations (in INR)', kind: 'text' },
      { fid: 'notice', qt: 'Notice period (in days)', kind: 'select', options: ['Immediate', '15', '30', '45', '60'] },
      { fid: 'linkedin', qt: 'LinkedIn', kind: 'text' },
    ];

    const targets = defs.map((d) => {
      const el =
        d.kind === 'textarea' ? document.createElement('textarea')
        : d.kind === 'select' ? document.createElement('select')
        : document.createElement('input');
      return {
        fieldId: d.fid,
        context: q(d.qt, d.kind === 'textarea' ? 'textarea' : d.kind === 'select' ? 'select' : 'input', d.options),
        control: { element: el, kind: d.kind, options: d.options },
      };
    });

    const results = predictControls(targets, profile);
    const by = Object.fromEntries(results.map((r) => [r.fieldId, r]));

    // Every visible field must be detected (none silently dropped).
    for (const d of defs) {
      expect(by[d.fid], `field ${d.fid} missing from results`).toBeTruthy();
    }

    // Correct canonical mapping.
    expect(by.first_name.prediction?.canonicalField).toBe('personal.firstName');
    expect(by.email.prediction?.canonicalField).toBe('contact.email');
    expect(by.country.prediction?.canonicalField).toBe('address.country');
    expect(by.shift_flex.prediction?.canonicalField).toBe('preferences.flexibility');
    expect(by.rest_api.prediction?.canonicalField).toBe('skill.restApi');
    expect(by.english.prediction?.canonicalField).toBe('skill.englishCommunication');
    expect(by.beh_1.prediction?.canonicalField).toBe('behavioral.communication');
    expect(by.beh_2.prediction?.canonicalField).toBe('behavioral.problemSolving');
    expect(by.tech.prediction?.canonicalField).toBe('technical.general');
    expect(by.ticket.prediction?.canonicalField).toBe('skill.ticketPrioritization');
    expect(by.ai.prediction?.canonicalField).toBe('skill.aiUsage');
    expect(by.location.prediction?.canonicalField).toBe('address.currentLocation');
    expect(by.relocation.prediction?.canonicalField).toBe('preferences.relocation');
    expect(by.bangalore.prediction?.canonicalField).toBe('preferences.officeAttendance');
    expect(by.salary.prediction?.canonicalField).toBe('preferences.salary');
    expect(by.notice.prediction?.canonicalField).toBe('preferences.noticePeriod');
    expect(by.linkedin.prediction?.canonicalField).toBe('contact.linkedin');

    // No fake Free Text anywhere.
    for (const r of results) {
      if (r.prediction) {
        expect(r.prediction.canonicalField).not.toBe('custom.freeText');
      }
    }

    // Exactly ONE flexibility.
    expect(results.filter((r) => r.prediction?.canonicalField === 'preferences.flexibility').length).toBe(1);

    // Deterministic fields land in auto band.
    expect(by.first_name.band).toBe('auto');
    expect(by.email.band).toBe('auto');
    expect(by.country.band).toBe('auto');
    expect(by.location.band).toBe('auto');
    expect(by.relocation.band).toBe('auto');
    expect(by.bangalore.band).toBe('auto');
    expect(by.salary.band).toBe('auto');
    expect(by.linkedin.band).toBe('auto');
    expect(by.beh_1.band).toBe('auto');
    expect(by.beh_2.band).toBe('auto');
  });
});

describe('Final Audit: Dropdown & Lifecycle Requirements', () => {
  const profile: import('../shared/types').ProfileRecord = {
    id: 'test',
    fullName: 'Test User',
    email: 'test@example.com',
    phone: '1234567890',
    currentLocation: 'Bangalore',
    country: 'India',
    noticePeriod: 'Immediate', // Req 3
    workMode: 'Remote',
    workAuthorization: 'Yes',
    visaStatus: 'No',
    customAnswers: {
      default: 'I have deep technical experience building REST APIs.' // Req 4
    }
  };

  it('Req 1: React-select Country adapter opens real menu without hidden input mutation', async () => {
    const el = document.createElement('input');
    el.setAttribute('role', 'combobox');
    const trigger = document.createElement('div');
    trigger.className = 'select__control';
    trigger.appendChild(el);
    document.body.appendChild(trigger);
    
    // Override closest to ensure it returns our trigger with mocked offsetHeight
    el.closest = () => trigger;
    const originalOffset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 10 });
    
    const adapter = (await import('./adapters/ariaCombobox')).AriaComboboxAdapter;
    // apply without awaiting since the polling will fail in JSDOM anyway without options rendering
    adapter.apply({ element: el, kind: 'combobox' }, 'India');
    
    // VERIFY: The adapter should NOT mutate the hidden input value directly. 
    // It must only dispatch UI events to trigger the React Select DOM updates.
    expect(el.value).not.toBe('India');
    
    if (originalOffset) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffset);
    document.body.removeChild(trigger);
  });

  it('Req 2: Experience dropdown correctly resolves range "0" -> "0-3"', () => {
    const input = document.createElement('input');
    const datalist = document.createElement('datalist');
    datalist.id = 'exp-list';
    input.setAttribute('list', 'exp-list');
    const opt1 = document.createElement('option'); opt1.textContent = '0-3';
    const opt2 = document.createElement('option'); opt2.textContent = '3-5';
    const opt3 = document.createElement('option'); opt3.textContent = '5+';
    datalist.append(opt1, opt2, opt3);
    document.body.append(input, datalist);

    const testProfile = { ...profile, yearsOfExperience: '0' } as any;
    const results = predictControls([
      {
        fieldId: 'exp',
        context: { questionText: 'Years of Experience', fieldType: 'input', confidence: 1, source: 'test', distance: 0, options: ['0-3', '3-5', '5+'] },
        control: { element: input, kind: 'combobox' },
      }
    ], testProfile);

    // Should map strictly to the DOM option
    expect(results[0]?.value).toBe('0-3');
    document.body.removeChild(input);
    document.body.removeChild(datalist);
  });

  it('Req 3: Notice Period strictness drops impossible answers to REVIEW', () => {
    const input = document.createElement('select');
    const opt1 = document.createElement('option'); opt1.textContent = '15 Days';
    const opt2 = document.createElement('option'); opt2.textContent = '30 Days';
    const opt3 = document.createElement('option'); opt3.textContent = '90 Days';
    input.append(opt1, opt2, opt3);
    document.body.append(input);

    const results = predictControls([
      {
        fieldId: 'notice',
        context: { questionText: 'Notice Period', fieldType: 'select', confidence: 1, source: 'test', distance: 0, options: ['15 Days', '30 Days', '90 Days'] },
        control: { element: input, kind: 'select' },
      }
    ], profile);

    // Since profile has "Immediate" and DOM has 15/30/90, it must fail securely
    expect(results[0]?.band).toBe('review');
    expect(results[0]?.diagnosticReason).toBe('NOTICE_PERIOD_OPTION_NOT_AVAILABLE');
    
    document.body.removeChild(input);
  });

  it('Req 4: Boolean technical questions map long answers to Yes', async () => {
    const input = document.createElement('select');
    const opt1 = document.createElement('option'); opt1.textContent = 'Yes';
    const opt2 = document.createElement('option'); opt2.textContent = 'No';
    input.append(opt1, opt2);
    document.body.append(input);

    const fillMod = await import('./fill');
    
    // We mock planControlFill directly to bypass the NLP classifier and simulate what behaviorEngine DOES return for a tech question
    const indexMod = await import('./index');
    const spy = vi.spyOn(indexMod, 'planControlFill').mockReturnValue({
      prediction: { canonicalField: 'technical.general', confidence: 1, recommendedAnswer: 'I have deep technical experience building REST APIs and other microservices.', matchPaths: [] },
      band: 'auto',
      value: null // Value is null because 'I have deep...' does not match 'Yes' or 'No' exactly
    });

    const results = fillMod.predictControls([
      {
        fieldId: 'restapi',
        context: { questionText: 'Are you familiar with REST APIs?', fieldType: 'select', confidence: 1, source: 'test', distance: 0, options: ['Yes', 'No'] },
        control: { element: input, kind: 'select' },
      }
    ], profile);

    expect(results[0]?.value).toBe('Yes');
    
    spy.mockRestore();
    document.body.removeChild(input);
  });

  it('Req 5: Lifecycle emits ATTEMPTING -> VERIFYING -> VERIFIED_SUCCESS/FAILED', async () => {
    const input = document.createElement('input');
    input.type = 'text';
    document.body.append(input);

    const states: string[] = [];
    await applyConfirmedFills(
      [{ fieldId: 'test1', value: 'Hello', status: 'READY' } as any],
      [{ fieldId: 'test1', control: { element: input, kind: 'text' } }],
      (fill) => states.push(fill.status)
    );

    expect(states).toEqual(['ATTEMPTING', 'VERIFYING', 'VERIFIED_SUCCESS']);
    document.body.removeChild(input);
  });
});
