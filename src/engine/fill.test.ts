import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { predictControls, applyConfirmedFills } from './fill';
import type { ProfileRecord } from '../shared/types';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });

const profile: ProfileRecord = {
  id: '1',
  fullName: 'Darshan V Sunkanur',
  email: 'darshan@example.com',
  phone: '1234567890',
  linkedin: 'linkedin.com/in/darshan',
  github: 'github.com/darshan',
  portfolio: 'portfolio.dev',
  currentLocation: 'Bangalore',
  country: 'India',
  ethnicity: 'Asian',
  salaryExpectation: '100000',
  noticePeriod: '2 weeks',
  workMode: 'Remote',
  workAuthorization: 'No',
  visaStatus: 'No',
  customAnswers: { default: 'I love building products.' },
};

describe('fill (Phase 3a)', () => {
  it('marks unknown fields as skipped in prediction', () => {
    const input = document.createElement('input');
    const results = predictControls([
      {
        fieldId: 'random',
        context: { questionText: 'Random', fieldType: 'input', confidence: 1, source: 'test', distance: 0 },
        control: { element: input, kind: 'text' },
      },
    ], profile);

    expect(results[0]?.band).toBe('skip');
  });

  it('predicts obvious text fields but does NOT mutate DOM', () => {
    const input = document.createElement('input');
    const results = predictControls([
      {
        fieldId: 'email',
        context: { questionText: 'Email Address', fieldType: 'input', confidence: 1, source: 'test', distance: 0 },
        control: { element: input, kind: 'text' },
      },
    ], profile);

    expect(results[0]?.prediction?.canonicalField).toBe('contact.email');
    expect(results[0]?.value).toBe('darshan@example.com');
    expect(input.value).toBe(''); // Proving test: no DOM mutation until confirmed
  });

  it('skips fields marked as user-edited', () => {
    const input = document.createElement('input');
    input.dataset.uaEdited = 'true';
    
    const results = predictControls([
      {
        fieldId: 'email',
        context: { questionText: 'Email Address', fieldType: 'input', confidence: 1, source: 'test', distance: 0 },
        control: { element: input, kind: 'text' },
      },
    ], profile);

    expect(results[0]?.band).toBe('skip');
    expect(results[0]?.diagnosticReason).toBe('user-edited');
    expect(results[0]?.isUserEdited).toBe(true);
  });

  it('performs semantic validation on comboboxes (moves to review on mismatch)', () => {
    const input = document.createElement('input');
    input.setAttribute('role', 'combobox');
    input.setAttribute('list', 'datalist1');
    const datalist = document.createElement('datalist');
    datalist.id = 'datalist1';
    const option1 = document.createElement('option');
    option1.textContent = 'Yes';
    const option2 = document.createElement('option');
    option2.textContent = 'No';
    datalist.appendChild(option1);
    datalist.appendChild(option2);
    document.body.appendChild(input);
    document.body.appendChild(datalist);

    const testProfile = { ...profile, customAnswers: { default: 'Fluent' } };

    const results = predictControls([
      {
        fieldId: 'relocation',
        context: { questionText: 'Additional Information', fieldType: 'input', confidence: 1, source: 'test', distance: 0 },
        control: { element: input, kind: 'combobox' },
      },
    ], testProfile);

    // Mapped to preferences.relocation which uses customAnswers fallback, but value is "Fluent" which is not Yes/No
    expect(results[0]?.diagnosticReason).toBe('OPTION_VALUE_MISMATCH');
    expect(results[0]?.band).toBe('review');
    
    document.body.removeChild(input);
    document.body.removeChild(datalist);
  });

  it('applyConfirmedFills mutates the DOM and returns an undo stack', async () => {
    const input = document.createElement('input');
    const fields = [
      {
        fieldId: 'email',
        context: { questionText: 'Email Address', fieldType: 'input', confidence: 1, source: 'test', distance: 0 },
        control: { element: input, kind: 'text' as const },
      },
    ];

    const undoStack = await applyConfirmedFills([{ fieldId: 'email', value: 'darshan@example.com' }], fields, () => {});

    expect(input.value).toBe('darshan@example.com');
    expect(undoStack.length).toBe(1);
    expect(undoStack[0]?.fieldId).toBe('email');
    expect(undoStack[0]?.previousValue).toBe('');
  });

  it('activates a checkbox through its associated label without double toggling', async () => {
    document.body.innerHTML = '<input id="updates" type="checkbox"><label for="updates">Receive updates</label>';
    const checkbox = document.getElementById('updates') as HTMLInputElement;
    const undoStack = await applyConfirmedFills([{ fieldId: 'updates', value: true }], [{
      fieldId: 'updates',
      control: { element: checkbox, kind: 'checkbox' as const },
    }], () => {});

    expect(checkbox.checked).toBe(true);
    expect(undoStack[0]?.previousValue).toBe(false);
  });
});
