import { describe, expect, it } from 'vitest';
import { collectTargets } from './collector';

describe('collector', () => {
  it('collects form fields from DOM', () => {
    document.body.innerHTML = `
      <form>
        <label for="email">Email Address</label>
        <input id="email" type="email" placeholder="name@example.com" />
        <label for="phone">Mobile Number</label>
        <input id="phone" type="tel" />
      </form>
    `;

    const fields = collectTargets();
    expect(fields.length).toBeGreaterThanOrEqual(2);
    expect(fields[0]?.context.questionText).toContain('Email');
  });

  it('skips password fields', () => {
    document.body.innerHTML = `<input type="password" id="secret" />`;
    const fields = collectTargets();
    expect(fields).toHaveLength(0);
  });

  it('skips hidden and submit controls', () => {
    document.body.innerHTML = `
      <form>
        <input type="hidden" value="x" />
        <input type="submit" value="Submit" />
        <input type="text" id="visible" />
      </form>
    `;
    const fields = collectTargets();
    expect(fields).toHaveLength(1);
  });

  it('detects cross-origin iframes and returns a dummy target', () => {
    document.body.innerHTML = `
      <form>
        <iframe id="cross-origin"></iframe>
        <input type="text" id="visible" />
      </form>
    `;
    const iframe = document.getElementById('cross-origin') as HTMLIFrameElement;
    // Mock throwing contentDocument getter to simulate cross-origin DOMException
    Object.defineProperty(iframe, 'contentDocument', {
      get: () => { throw new Error('SecurityError: Blocked a frame with origin from accessing a cross-origin frame.'); }
    });

    const fields = collectTargets();
    expect(fields).toHaveLength(2);
    const iframeField = fields.find(f => f.control.kind === 'iframe');
    expect(iframeField).toBeDefined();
    expect(iframeField?.fieldId).toContain('iframe-cross-origin');
  });

  it('extracts aria-labelledby label across Shadow DOM boundary using getRootNode', () => {
    // Setup a shadow DOM environment
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    
    // The label is inside the shadow root
    const label = document.createElement('label');
    label.id = 'shadow-label';
    label.textContent = 'Custom Country Selection';
    
    // The input is also inside the shadow root and points to the label
    const input = document.createElement('input');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-labelledby', 'shadow-label');
    
    shadow.appendChild(label);
    shadow.appendChild(input);

    const fields = collectTargets();
    const field = fields.find(f => f.control.element === input);
    
    expect(field).toBeDefined();
    expect(field?.context.questionText).toBe('Custom Country Selection');
    
    document.body.removeChild(host);
  });
});
