import { describe, expect, it, vi } from 'vitest';
import { isSelfInducedMutation } from '../content-script/index';

describe('MutationObserver with jsdom', () => {
  it('should observe mutations and fire', async () => {
    vi.useFakeTimers();
    const form = document.createElement('form');
    document.body.appendChild(form);
    
    let passCount = 0;
    const observer = new MutationObserver(() => {
      passCount++;
    });
    
    observer.observe(form, { childList: true, subtree: true });
    
    // Mutate
    const input = document.createElement('input');
    form.appendChild(input);
    
    // In jsdom, mutations are processed asynchronously (microtasks).
    // Let's see if vi.runAllTicks() or await Promise.resolve() triggers it.
    await Promise.resolve();
    
    expect(passCount).toBe(1);
    
    vi.useRealTimers();
  });

  // ── H10: our own class/outline/data-ua-* changes must NOT count as a new discovery ──
  it('H10: our own .ua-* class + outline + data-ua attribute changes are self-induced', () => {
    const input = document.createElement('input');
    const records: MutationRecord[] = [
      { type: 'attributes', target: input, attributeName: 'class' } as unknown as MutationRecord,
      { type: 'attributes', target: input, attributeName: 'style' } as unknown as MutationRecord,
      { type: 'attributes', target: input, attributeName: 'data-ua-fill-status' } as unknown as MutationRecord,
    ];
    expect(isSelfInducedMutation(records)).toBe(true);
  });

  it('H10: a childList mutation that adds a real form control is NOT self-induced', () => {
    const wrapper = document.createElement('div');
    const newField = document.createElement('input');
    const record = {
      type: 'childList',
      target: document.body,
      addedNodes: [newField] as unknown as NodeList,
      removedNodes: [] as unknown as NodeList,
    } as unknown as MutationRecord;
    expect(isSelfInducedMutation([record])).toBe(false);

    // A wrapper div that *contains* a field also counts as a genuine discovery.
    wrapper.appendChild(document.createElement('select'));
    const wrapperRecord = {
      type: 'childList',
      target: document.body,
      addedNodes: [wrapper] as unknown as NodeList,
      removedNodes: [] as unknown as NodeList,
    } as unknown as MutationRecord;
    expect(isSelfInducedMutation([wrapperRecord])).toBe(false);
  });

  it('H10: purely cosmetic childList changes (no form control) are self-induced', () => {
    const span = document.createElement('span');
    span.textContent = 'saved';
    const record = {
      type: 'childList',
      target: document.body,
      addedNodes: [span] as unknown as NodeList,
      removedNodes: [] as unknown as NodeList,
    } as unknown as MutationRecord;
    expect(isSelfInducedMutation([record])).toBe(true);
  });
});
