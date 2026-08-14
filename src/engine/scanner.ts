import { collectTargets } from './collector';
import type { FieldContext } from '../shared/types';
import type { ControlTarget } from './controls';

export function waitForMutationQuietWindow(timeoutMs: number, hardCapMs: number): Promise<void> {
  return new Promise((resolve) => {
    const waitStart = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let hardCapTimer: ReturnType<typeof setTimeout>;
    
    const observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        finish();
      }, timeoutMs);
    });

    const finish = () => {
      clearTimeout(timer);
      clearTimeout(hardCapTimer);
      observer.disconnect();
      console.log(`[Universal Autofill] waitForMutationQuietWindow resolved after ${Date.now() - waitStart}ms`);
      resolve();
    };

    observer.observe(document.body, { subtree: true, childList: true, attributes: true });

    timer = setTimeout(() => {
      finish();
    }, timeoutMs);

    hardCapTimer = setTimeout(() => {
      console.warn(`[Universal Autofill] Mutation quiet window hit hard cap of ${hardCapMs}ms`);
      finish();
    }, hardCapMs);
  });
}

function findScrollTargets(root: Document | Element): Element[] {
  const targets: Element[] = [];
  const elements = Array.from(root.querySelectorAll('*'));
  for (const el of elements) {
    if (el.scrollHeight > el.clientHeight + 10) {
      const style = window.getComputedStyle(el);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        targets.push(el);
      }
    }
    // Also pierce iframes
    if (el.tagName.toLowerCase() === 'iframe') {
      try {
        const iDoc = (el as HTMLIFrameElement).contentDocument;
        if (iDoc) {
          targets.push(...findScrollTargets(iDoc));
        }
      } catch (e) {
        // Cross-origin
      }
    }
  }
  return targets;
}

export async function performFullPageScan(): Promise<Array<{ fieldId: string; context: FieldContext; control: ControlTarget }>> {
  const HARD_CAP_TOTAL_MS = 15000;
  const startTime = Date.now();

  let scrollTargets: Array<Element | Window> = [window];
  scrollTargets.push(...findScrollTargets(document));

  const originalScrollPositions = new Map<Element | Window, { top: number, left: number }>();
  for (const target of scrollTargets) {
    if (target === window) {
      originalScrollPositions.set(target, { top: window.scrollY, left: window.scrollX });
    } else {
      const el = target as Element;
      originalScrollPositions.set(target, { top: el.scrollTop, left: el.scrollLeft });
    }
  }

  const processedElements = new WeakSet<HTMLElement>();
  const allDetectedFields: Array<{ fieldId: string; context: FieldContext; control: ControlTarget }> = [];

  // Step C - Initial settle wait
  console.log(`[Universal Autofill] Step C: Initial settle wait. scrollTargets length: ${scrollTargets.length}`);
  await waitForMutationQuietWindow(200, 3000);

  // Step D - Progressive scroll pass
  for (const target of scrollTargets) {
    const isWindow = target === window;
    console.log(`[Universal Autofill] Step D: Processing target ${isWindow ? 'window' : (target as Element).tagName + '#' + (target as Element).id}`);
    
    let currentPosition = 0;
    
    let clientHeight = target === window ? window.innerHeight : (target as Element).clientHeight;
    let increment = clientHeight * 0.8;
    
    // Fallback if clientHeight is 0
    if (increment <= 0) increment = 300;

    let iterations = 0;
    
    while (true) {
      if (Date.now() - startTime > HARD_CAP_TOTAL_MS) {
        console.warn('[Universal Autofill] Global scan timeout reached (15s). Returning partial results.');
        // Send message to popup to show toast
        chrome.runtime.sendMessage({ type: 'SCAN_TIMEOUT_WARNING' }).catch(() => {});
        return allDetectedFields; // Return whatever was collected so far
      }
      
      const scrollHeight = target === window ? document.documentElement.scrollHeight : (target as Element).scrollHeight;
      if (currentPosition >= scrollHeight || iterations >= 50) {
        break;
      }

      const beforePos = target === window ? window.scrollY : (target as Element).scrollTop;

      if (target === window) {
        window.scrollTo({ top: currentPosition, behavior: 'instant' });
      } else {
        (target as Element).scrollTo({ top: currentPosition, behavior: 'instant' });
      }

      const afterPos = target === window ? window.scrollY : (target as Element).scrollTop;
      console.log(`[Universal Autofill] Iteration ${iterations}: scrolled target to ${currentPosition}. Actual position is now ${afterPos} (was ${beforePos}). scrollHeight: ${scrollHeight}`);

      await waitForMutationQuietWindow(200, 3000);

      const scopedRoot = target === window ? document : (target as Element);
      const targetsFound = collectTargets(scopedRoot);
      
      for (const field of targetsFound) {
        const el = field.control.element;
        if (el instanceof HTMLElement && !processedElements.has(el)) {
          allDetectedFields.push(field);
          processedElements.add(el);
        }
      }

      currentPosition += increment;
      iterations++;
    }

    // Step D (Mod 2) - Re-discover scrollable containers after the window pass completes
    if (target === window) {
      const newTargets = findScrollTargets(document);
      for (const newTarget of newTargets) {
        if (!scrollTargets.includes(newTarget)) {
          scrollTargets.push(newTarget);
          originalScrollPositions.set(newTarget, { top: newTarget.scrollTop, left: newTarget.scrollLeft });
        }
      }
    }
  }

  // Step E - Restore original scroll position
  for (const target of scrollTargets) {
    const pos = originalScrollPositions.get(target);
    if (pos) {
      if (target === window) {
        window.scrollTo({ top: pos.top, behavior: 'smooth' });
      } else {
        (target as Element).scrollTo({ top: pos.top, behavior: 'smooth' });
      }
    }
  }

  // Step F - Return
  return allDetectedFields;
}
