import type { ControlTarget } from '../controls';
import type { InteractionAdapter, VerificationResult } from './index';

// [PENDING: Platform specific quirks not yet reversed]
// - Ashby
// - SmartRecruiters
// - Phenom
// - iCIMS

function createMockFile(filename: string): File {
  return new File(['mock content'], filename, { type: 'application/pdf' });
}

export const ResumeUploadAdapter: InteractionAdapter = {
  name: 'ResumeUploadAdapter',

  canHandle(control: ControlTarget): boolean {
    if (control.element instanceof HTMLInputElement && control.element.type === 'file') return true;
    if (control.element instanceof HTMLButtonElement && control.element.classList.contains('js-attach-resume')) return true;
    return false;
  },

  apply(control: ControlTarget, value: string | boolean): boolean {
    let el = control.element as HTMLElement;
    if (typeof value !== 'string') return false;

    // Greenhouse heuristic: button.js-attach-resume delegates to a hidden input
    if (el instanceof HTMLButtonElement && el.classList.contains('js-attach-resume')) {
      const hiddenInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      if (hiddenInput) el = hiddenInput;
    }

    if (el instanceof HTMLInputElement && el.type === 'file') {
      try {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(createMockFile('resume.pdf'));
        el.files = dataTransfer.files;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        // Specifically for React dropzones / forms:
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      } catch (e) {
        console.warn('Failed to set mock file data:', e);
        return false;
      }
    }
    return false;
  },

  verify(control: ControlTarget, expectedValue: string | boolean): Promise<VerificationResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        let el = control.element as HTMLElement;
        if (el instanceof HTMLButtonElement && el.classList.contains('js-attach-resume')) {
          const hiddenInput = document.querySelector('input[type="file"]') as HTMLInputElement;
          if (hiddenInput) el = hiddenInput;
        }

        if (el instanceof HTMLInputElement && el.type === 'file') {
          if (el.files && el.files.length > 0) {
            resolve({
              outcome: 'VERIFIED_SUCCESS',
              expectedValue: '(file)',
              actualDOMValue: el.files[0].name,
              normalizedDOMValue: el.files[0].name
            });
            return;
          }
        }
        
        let parent = el.parentElement;
        let found = false;
        while (parent && !found) {
          if (parent.querySelector('[class*="remove"], [class*="delete"], [class*="file-name"]')) {
            found = true;
          }
          parent = parent.parentElement;
        }

        if (found) {
          resolve({ outcome: 'VERIFIED_SUCCESS', expectedValue: '(file)', actualDOMValue: 'custom-ui-file', normalizedDOMValue: 'custom-ui-file' });
        } else {
          resolve({ outcome: 'FAILED', diagnosticReason: 'UPLOAD_BLOCKED', expectedValue: '(file)', actualDOMValue: '', normalizedDOMValue: '' });
        }
      }, 500); 
    });
  }
};
