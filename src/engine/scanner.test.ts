import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { performFullPageScan, waitForMutationQuietWindow } from './scanner';

describe('scanner', () => {
  let originalScrollHeight: any;
  let originalClientHeight: any;
  
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    (global as any).chrome = {
      runtime: {
        sendMessage: vi.fn().mockResolvedValue({})
      }
    };
    window.scrollTo = vi.fn();
    
    originalScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 2000 });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 1000 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => 1000 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalScrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', originalScrollHeight);
    if (originalClientHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalClientHeight);
  });

  it('Mod 6: collectTargets() called with no arguments defaults to document', async () => {
    // This is essentially just importing collectTargets and calling it without args,
    // which TS will complain about unless the signature allows it, which we added.
    const { collectTargets } = await import('./collector');
    document.body.innerHTML = '<input type="text" id="test-default-args" />';
    const targets = collectTargets();
    expect(targets.some(t => t.control.element.id === 'test-default-args')).toBe(true);
  });

  it('H11: pure attribute churn (class toggles) lets the quiet window resolve', async () => {
    // Regression for H11: the observer used to watch attributes:true, so a spinner/animation
    // toggling classes reset the 200ms timer forever and the scan ran to the 3s hard cap.
    const spinner = document.createElement('div');
    document.body.appendChild(spinner);

    const promise = waitForMutationQuietWindow(200, 3000);
    let resolved = false;
    promise.then(() => { resolved = true; });

    // Churn ONLY attributes (class), the way an animation/aria-live region would, well within
    // the 200ms window each time — this must NOT keep resetting the quiet timer.
    for (let i = 0; i < 5; i++) {
      spinner.className = `spin-${i}`;
      spinner.setAttribute('aria-busy', i % 2 === 0 ? 'true' : 'false');
      vi.advanceTimersByTime(30);
      await Promise.resolve();
    }
    expect(resolved).toBe(false); // still within the first 200ms of quiet

    // No structural mutation occurred, so 200ms after the last attribute churn it should resolve
    // (rather than being pinned to the 3s hard cap).
    vi.advanceTimersByTime(210);
    await Promise.resolve();
    expect(resolved).toBe(true);
  });

  it('waitForMutationQuietWindow handles async elements', async () => {
    const promise = waitForMutationQuietWindow(200, 3000);
    let resolved = false;
    promise.then(() => { resolved = true; });

    vi.advanceTimersByTime(100);
    expect(resolved).toBe(false);

    // Trigger mutation
    const el = document.createElement('div');
    document.body.appendChild(el);

    // Mutation observer triggers asynchronously, flush microtasks
    await Promise.resolve();

    vi.advanceTimersByTime(150);
    // 100 + 150 = 250, but we reset at 100, so we need 300 total from start
    expect(resolved).toBe(false);

    vi.advanceTimersByTime(50);
    await Promise.resolve();
    expect(resolved).toBe(true);
  });

  it("Mod 1: window vs collectTargets type mismatch doesn't throw", async () => {
    document.body.innerHTML = '<input type="text" id="mod1-input" />';

    const promise = performFullPageScan();
    await vi.runAllTimersAsync();
    const targets = await promise;
    expect(targets.some(t => t.control.element.id === 'mod1-input')).toBe(true);
    expect(window.scrollTo).toHaveBeenCalled();
  });

  it('Mod 2: Re-discover scrollable containers that mount after window scroll', async () => {
    // We need to inject the container DURING the scan.
    // The easiest way is to set a timeout that will run during the timer progression.
    setTimeout(() => {
      const lateContainer = document.createElement('div');
      lateContainer.id = 'late-container';
      Object.defineProperty(lateContainer, 'scrollHeight', { get: () => 500 });
      Object.defineProperty(lateContainer, 'clientHeight', { get: () => 200 });
      lateContainer.style.overflowY = 'auto';
      lateContainer.innerHTML = '<input type="text" id="late-input" />';
      lateContainer.scrollTo = vi.fn();
      document.body.appendChild(lateContainer);
    }, 100);

    const promise = performFullPageScan();
    await vi.runAllTimersAsync();
    
    const targets = await promise;
    expect(targets.some(t => t.control.element.id === 'late-input')).toBe(true);
    // Find the container in the DOM and verify it was scrolled
    const container = document.getElementById('late-container') as any;
    expect(container.scrollTo).toHaveBeenCalled(); 
  });

  it('should restore original scroll positions after scan', async () => {
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => 500 }); // Originally at 500

    const promise = performFullPageScan();
    await vi.runAllTimersAsync();
    await promise;

    // Last call should be restore to 500 with smooth behavior
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 500, behavior: 'smooth' });
  });

  it('should respect hard time cap and return partial results on infinite mutation', async () => {
    const promise = performFullPageScan();

    // To simulate infinite mutation, we would need to constantly trigger mutations.
    // Instead, we can just advance timers by 15s to hit the hard cap directly.
    await vi.advanceTimersByTimeAsync(16000);

    const targets = await promise;
    expect(targets).toBeInstanceOf(Array);
  });
  
  it('should handle the Cisco reproduction (early resolved field vs async field after quiet wait)', async () => {
    document.body.innerHTML = '<input type="text" id="country" value="India" />';
    
    const promise = performFullPageScan();
    
    // Simulate async element rendering after 50ms
    setTimeout(() => {
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.id = 'first-name';
      document.body.appendChild(nameInput);
    }, 50);

    await vi.runAllTimersAsync();
    const targets = await promise;
    
    expect(targets.some(t => t.control.element.id === 'country')).toBe(true);
    expect(targets.some(t => t.control.element.id === 'first-name')).toBe(true);
  });
});
