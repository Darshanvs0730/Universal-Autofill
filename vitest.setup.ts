import { vi } from 'vitest';

// JSDOM doesn't support layout, so getBoundingClientRect always returns 0.
// Mock it so that elements are considered visible by default in tests.
if (typeof window !== 'undefined' && typeof window.HTMLElement !== 'undefined') {
  window.HTMLElement.prototype.getBoundingClientRect = () => ({
    width: 100,
    height: 20,
    top: 0,
    left: 0,
    right: 100,
    bottom: 20,
    x: 0,
    y: 0,
    toJSON: () => {}
  });
}
