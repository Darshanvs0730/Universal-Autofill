import { describe, expect, it, vi } from 'vitest';
import { collectTargets } from './collector';
import type { ProfileRecord } from '../shared/types';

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
});
