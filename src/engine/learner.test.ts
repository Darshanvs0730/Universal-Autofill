import { describe, expect, it } from 'vitest';
import { saveCorrection, loadCorrections } from './learner';

describe('learner', () => {
  it('creates correction records', async () => {
    await saveCorrection({
      site: 'example.com',
      fieldSignature: 'email',
      correctedValue: 'darshan@example.com',
      createdAt: Date.now()
    });

    const current = await loadCorrections();
    expect(current[0].site).toBe('example.com');
    expect(current[0].correctedValue).toBe('darshan@example.com');
  });
});
