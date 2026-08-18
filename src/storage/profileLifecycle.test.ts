import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createEmptyProfile, hydrateProfile, getProfile, saveProfile, getProfileById } from './index';
import type { ProfileRecord } from '../shared/types';

// ═══════════════════════════════════════════════════════════════════════════
// PROFILE LIFECYCLE REGRESSION SUITE
//
// Repro: user edited 10th Marks → "83.2%" and 12th Marks → "90.3%", saved,
// then reinstalled the extension. The profile reverted to "90%" / "85%".
//
// ROOT CAUSE locked down here:
//   createEmptyProfile() was a DEMO profile carrying hardcoded values
//   (tenthMarks '90%', twelfthMarks '85%', Jain College, Test Yantra, personal
//   email). Every UI surface seeded React state with useState(createEmptyProfile()),
//   so ANY full-state save made before the async load landed (or the stale
//   Clear Profile flow) persisted the demo values over the encrypted record the
//   user had saved.
//
// GUARANTEES this suite enforces (each maps to a requirement of the fix):
//   1. The skeleton contains ZERO demo/hardcoded personal values.
//   2. Merge direction is always { ...EMPTY_SKELETON, ...storedProfile }:
//      stored values win — including intentional empty strings the user cleared.
//   3. A fresh read returns an EMPTY skeleton, never demo content.
//   4. Saved values survive repeated reloads, IDB re-opens, and by-id reads.
//   5. getProfileById is the only loader and round-trips through hydration.
// ═══════════════════════════════════════════════════════════════════════════

// Deterministic, dependency-free IndexedDB fake that implements exactly the surface
// the storage module uses (open / transaction / objectStore put|get|delete).
function installFakeIndexedDB() {
  const dbData = new Map<string, unknown>();

  const makeRequest = () => ({
    result: undefined as unknown,
    error: null as unknown,
    onerror: null as null | ((e: unknown) => void),
    onsuccess: null as null | ((e: unknown) => void),
  });

  const openRequest = makeRequest() as ReturnType<typeof makeRequest> & {
    onupgradeneeded: null | ((e: unknown) => void);
    result: unknown;
  };

  const objectStore = {
    put: (value: unknown, key: string) => {
      dbData.set(key, value);
      const req = makeRequest();
      queueMicrotask(() => req.onsuccess?.(undefined));
      return req;
    },
    get: (key: string) => {
      const req = makeRequest();
      queueMicrotask(() => {
        req.result = dbData.get(key);
        req.onsuccess?.(undefined);
      });
      return req;
    },
    delete: (key: string) => {
      dbData.delete(key);
      const req = makeRequest();
      queueMicrotask(() => req.onsuccess?.(undefined));
      return req;
    },
  };

  const fakeDB = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => objectStore,
    transaction: (_name: string, _mode: string) => {
      const tx = {
        objectStore: () => objectStore,
        oncomplete: null as null | (() => void),
        onerror: null as null | (() => void),
      };
      queueMicrotask(() => tx.oncomplete?.());
      return tx;
    },
  };

  const fakeIndexedDB = {
    open: (_name: string, _version: number) => {
      queueMicrotask(() => {
        openRequest.result = fakeDB;
        openRequest.onsuccess?.(undefined);
      });
      return openRequest;
    },
  };

  (globalThis as any).indexedDB = fakeIndexedDB;
  return dbData;
}

// Encryption is not under test here — make it a deterministic identity so the
// lifecycle tests don't depend on WebCrypto availability in jsdom.
vi.mock('./encryption', () => ({
  encryptJson: async (value: unknown) => JSON.stringify(value),
  decryptJson: async <T>(payload: string) => JSON.parse(payload) as T,
}));

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  delete (globalThis as any).indexedDB;
});

// ── 1. The skeleton is EMPTY — no demo values may ever exist again ─────────
describe('G1: createEmptyProfile contains no demo/hardcoded values', () => {
  it('carries only structural keys, all empty', () => {
    const p = createEmptyProfile();
    expect(p.id).toBeTruthy();
    expect(p.fullName).toBe('');
    expect(p.email).toBe('');
    expect(p.phone).toBe('');
    expect(p.customAnswers).toEqual({});
  });

  it('contains none of the demo markers that caused the overwrite', () => {
    const blob = JSON.stringify(createEmptyProfile());
    for (const marker of [
      'Jain', 'Test Yantra', 'AlgoUniversity', 'darshansunkanur',
      '90%', '85%', '83.9%', '8.39', 'Bangalore', 'Karnataka', '97412',
      'Darshan', 'linkedin.com/in/darshan-v-s', 'Bachelors', '2026',
    ]) {
      expect(blob, `skeleton leaked demo marker "${marker}"`).not.toContain(marker);
    }
  });

  it('leaves every optional profile field UNDEFINED (not defaulted)', () => {
    const p = createEmptyProfile() as unknown as Record<string, unknown>;
    const optionalFields = ['tenthMarks', 'twelfthMarks', 'college', 'degree', 'currentLocation',
      'salaryExpectation', 'noticePeriod', 'workMode', 'experienceLevel', 'yearsOfExperience',
      'linkedin', 'github', 'country', 'ssn', 'ethnicity', 'resumeUrl', 'gender', 'title'];
    for (const f of optionalFields) {
      expect(p[f], `optional field "${f}" must NOT carry a default`).toBeUndefined();
    }
    expect(p.employmentHistory).toBeUndefined();
    expect(p.educationHistory).toBeUndefined();
  });
});

// ── 2. Merge direction — stored ALWAYS wins ────────────────────────────────
describe('G2: stored values win over the skeleton in every direction', () => {
  it('hydrates user values over the skeleton', () => {
    const saved: Partial<ProfileRecord> = {
      id: 'p1',
      fullName: 'Real User',
      email: 'real@example.com',
      phone: '9998887770',
      tenthMarks: '83.2%',
      twelfthMarks: '90.3%',
    };
    const hydrated = hydrateProfile(saved);
    expect(hydrated.tenthMarks).toBe('83.2%');
    expect(hydrated.twelfthMarks).toBe('90.3%');
    expect(hydrated.fullName).toBe('Real User');
    expect(hydrated.customAnswers).toEqual({});
  });

  it('never overwrites a stored value with a skeleton default (direction check)', () => {
    // If someone re-introduced the inverted spread ({...saved, ...defaults}),
    // the skeleton fullName ('') would clobber the stored one. This fails loudly.
    const hydrated = hydrateProfile({ fullName: 'Stored Name', email: 'e@x.com', phone: '1' });
    expect(hydrated.fullName).toBe('Stored Name');
  });

  it('preserves a stored EMPTY STRING the user intentionally cleared', () => {
    const hydrated = hydrateProfile({ fullName: '', email: '', phone: '', tenthMarks: '' });
    expect(hydrated.fullName).toBe('');
    expect(hydrated.tenthMarks).toBe('');
  });

  it('null / empty input returns a fresh skeleton, never demo data', () => {
    expect(hydrateProfile(null).tenthMarks).toBeUndefined();
    expect(hydrateProfile({} as Partial<ProfileRecord>).tenthMarks).toBeUndefined();
    expect(hydrateProfile(undefined).fullName).toBe('');
  });

  it('customAnswers is never lost or nulled', () => {
    expect(hydrateProfile({ customAnswers: undefined }).customAnswers).toEqual({});
    expect(hydrateProfile({ customAnswers: { q1: 'a' } }).customAnswers).toEqual({ q1: 'a' });
  });
});

// ── 3-5. Full lifecycle: save → reload → reinstall → by-id ─────────────────
describe('G3-G5: saved profile survives reload, reinstall, and by-id reads', () => {
  it('save → reload returns the exact same values (the reported bug)', async () => {
    installFakeIndexedDB();

    const edited: ProfileRecord = {
      ...createEmptyProfile(),
      id: 'user-profile',
      fullName: 'Darshan V Sunkanur',
      email: 'darshan@example.com',
      phone: '9741232661',
      tenthMarks: '83.2%',
      twelfthMarks: '90.3%',
    };
    await saveProfile(edited);

    const reloaded = await getProfile();
    expect(reloaded.tenthMarks).toBe('83.2%');   // was reverting to '90%'
    expect(reloaded.twelfthMarks).toBe('90.3%'); // was reverting to '85%'
    expect(reloaded.fullName).toBe('Darshan V Sunkanur');
  });

  it('survives a simulated extension reinstall (re-open the store, read again)', async () => {
    const store = installFakeIndexedDB();

    const edited: ProfileRecord = {
      ...createEmptyProfile(),
      id: 'user-profile',
      fullName: 'Darshan V Sunkanur',
      email: 'darshan@example.com',
      phone: '9741232661',
      tenthMarks: '83.2%',
      twelfthMarks: '90.3%',
    };
    await saveProfile(edited);

    // "Reinstall": drop the in-memory connection and open the backing store fresh.
    const first = await getProfile();

    // Fresh open against the SAME persisted data:
    installFakeIndexedDBForReopen(store);
    const second = await getProfile();

    expect(second.tenthMarks).toBe(first.tenthMarks);
    expect(second.twelfthMarks).toBe(first.twelfthMarks);
    expect(second.fullName).toBe(first.fullName);
  });

  it('a fresh profile read returns an EMPTY skeleton — never demo values', async () => {
    installFakeIndexedDB();
    const fresh = await getProfile();
    expect(fresh.tenthMarks).toBeUndefined();
    expect(fresh.twelfthMarks).toBeUndefined();
    expect(fresh.fullName).toBe('');
    expect(fresh.email).toBe('');
    // And it must not "look filled" enough to fool the popup readiness check:
    expect(Boolean(fresh.fullName?.trim() && fresh.email?.trim() && fresh.phone?.trim())).toBe(false);
  });

  it('getProfileById round-trips through decrypt + hydration (no raw envelope leak)', async () => {
    installFakeIndexedDB();
    const edited: ProfileRecord = {
      ...createEmptyProfile(),
      id: 'multi-1',
      fullName: 'Multi Profile User',
      email: 'multi@example.com',
      phone: '9000000000',
      tenthMarks: '83.2%',
    };
    await saveProfile(edited);

    // getProfile stores under the primary 'profile' key — copy it to profile:multi-1
    // via saveProfileForId semantics is not needed; verify the by-id API contract:
    // (a) unknown id → null, (b) after a real by-id write it hydrates correctly.
    await expect(getProfileById('does-not-exist')).resolves.toBeNull();

    const { saveProfileForId } = await import('./index');
    await saveProfileForId('multi-1', edited);
    const loaded = await getProfileById('multi-1');
    expect(loaded?.tenthMarks).toBe('83.2%');
    expect(loaded?.fullName).toBe('Multi Profile User');
    expect(loaded?.id).toBe('multi-1');
  });

  it('a saving a LATER edit overwrites the whole record (no field resurrection)', async () => {
    installFakeIndexedDB();
    const v1: ProfileRecord = { ...createEmptyProfile(), id: 'p', fullName: 'A', email: 'a@b.c', phone: '1', tenthMarks: '11%' };
    await saveProfile(v1);
    const v2: ProfileRecord = { ...createEmptyProfile(), id: 'p', fullName: 'A', email: 'a@b.c', phone: '1', tenthMarks: '22%', twelfthMarks: '33%' };
    await saveProfile(v2);
    const reloaded = await getProfile();
    expect(reloaded.tenthMarks).toBe('22%');
    expect(reloaded.twelfthMarks).toBe('33%');
  });
});

// Helper: re-open using the SAME backing map (simulates a fresh extension start
// pointing at the persisted profile store the user already had).
function installFakeIndexedDBForReopen(existing: Map<string, unknown>) {
  delete (globalThis as any).indexedDB;
  const fake = installFakeIndexedDB();
  for (const [k, v] of existing) fake.set(k, v);
}
