import type { AutofillSession } from '../shared/types';
import { ProfileRecord, validateProfileRecord, StorageEnvelope, scrubProfileSecrets } from '../shared/types';
import { decryptJson, encryptJson } from './encryption';

/**
 * SINGLE SOURCE OF TRUTH — the empty profile skeleton.
 *
 * PROFILE BUG (fixed): this function used to return a "demo profile" full of hard
 * real-person data (tenthMarks '90%', twelfthMarks '85%', Jain College, Test Yantra,
 * personal email/phone). Because every surface (settings panel, landing page, popup,
 * both background scripts) seeded React state with `useState(createEmptyProfile())`,
 * ANY later full-state save — e.g. the SettingsPanel effect saving while the freshly
 * loaded profile had not landed yet, or the Clear Profile button — rewrote IndexedDB
 * with the demo values, clobbering user edits ("83.2%/90.3%" reverted to "90%/85%").
 *
 * The skeleton now contains ONLY the structurally required fields, all empty.
 * Demo/default values must never be reintroduced here (regression-tested in
 * src/storage/profileLifecycle.test.ts).
 */
export function createEmptyProfile(): ProfileRecord {
  return {
    id: crypto.randomUUID(),
    fullName: '',
    email: '',
    phone: '',
    customAnswers: {},
  };
}

/** The same skeleton minus the generated id — used ONLY for field-presence hydration. */
function profileSkeleton(): Omit<ProfileRecord, 'id'> {
  const { id: _id, ...rest } = createEmptyProfile();
  return rest;
}

/**
 * PROFILE HYDRATION — the ONLY merge rule in this codebase.
 *
 *   profile = { ...EMPTY_SKELETON, ...storedProfile }
 *
 * Stored values ALWAYS win; the skeleton only supplies structurally required fields
 * that are completely absent. This is nullish by nature: a key is filled from the
 * skeleton only when the stored profile does not define it at all — it can never
 * overwrite user data (including intentional empty strings the user cleared), and it
 * can never inject demo values because the skeleton is empty.
 */
export function hydrateProfile(partial: Partial<ProfileRecord> | null | undefined, idFallback?: string): ProfileRecord {
  if (!partial || typeof partial !== 'object') return createEmptyProfile();
  return {
    ...profileSkeleton(),
    ...partial,
    id: partial.id || idFallback || crypto.randomUUID(),
    customAnswers: { ...(partial.customAnswers ?? {}) },
  };
}

const DB_NAME = 'universal-autofill';
const DB_VERSION = 2; // bumped: added profiles array
const PROFILE_KEY = 'profile';
const PROFILES_KEY = 'profiles';
const SESSION_KEY = 'sessions';
const SECRET_KEY = 'secret';

function wrap<T>(value: T): StorageEnvelope<T> {
  return { version: DB_VERSION, updatedAt: Date.now(), value };
}

async function openStore() {
  if (!('indexedDB' in globalThis)) {
    throw new Error('IndexedDB is not available');
  }

  return await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv');
      }
    };

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function readKey<T>(key: string): Promise<StorageEnvelope<T> | undefined> {
  const db = await openStore();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readonly');
    const store = tx.objectStore('kv');
    const req = store.get(key);

    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result as StorageEnvelope<T> | undefined);
  });
}

async function writeKey<T>(key: string, value: T): Promise<void> {
  const db = await openStore();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    const req = store.put(wrap(value), key);

    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteKey(key: string): Promise<void> {
  const db = await openStore();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    const req = store.delete(key);

    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getSecret(): Promise<string | null> {
  const entry = await readKey<string>(SECRET_KEY);
  return entry?.value ?? null;
}

async function ensureSecret(): Promise<string> {
  const existing = await getSecret();
  if (existing) return existing;
  const secret = crypto.randomUUID();
  await writeKey(SECRET_KEY, secret);
  return secret;
}

export async function getProfile(): Promise<ProfileRecord> {
  const entry = await readKey<string>(PROFILE_KEY);
  if (!entry?.value) return createEmptyProfile();

  try {
    const secret = await ensureSecret();
    const saved = await decryptJson<Partial<ProfileRecord>>(entry.value, secret);
    // Merge direction is load-bearing and enforced by hydrateProfile():
    //   { ...EMPTY_SKELETON, ...saved }
    // Stored values ALWAYS win (even empty strings the user cleared); the skeleton
    // only supplies structurally required keys that are completely missing. There is
    // NO demo/default content in the skeleton, so this merge can never overwrite
    // user data with placeholder values.
    const hydrated = hydrateProfile(saved);

    const validated = validateProfileRecord(hydrated);
    if (!validated) {
      console.error('[Universal Autofill] Decrypted profile is corrupted, returning empty profile');
      return createEmptyProfile();
    }
    return validated;
  } catch {
    // Decryption failed (key mismatch, corrupted data). Return an EMPTY skeleton so
    // the UI prompts setup — never fabricate demo values that could later be saved
    // over the user's real (but currently undecryptable) data.
    return createEmptyProfile();
  }
}


export async function saveProfile(profile: ProfileRecord): Promise<void> {
  const secret = await ensureSecret();
  const encrypted = await encryptJson(profile, secret);
  await writeKey(PROFILE_KEY, encrypted);
}

export async function getSessions(): Promise<AutofillSession[]> {
  const entry = await readKey<string>(SESSION_KEY);
  if (!entry?.value) return [];
  const secret = await ensureSecret();
  return await decryptJson<AutofillSession[]>(entry.value, secret);
}

export async function saveSession(session: AutofillSession): Promise<void> {
  const sessions = await getSessions();
  const next = [session, ...sessions.filter((existing) => existing.sessionId !== session.sessionId)].slice(0, 100);
  const secret = await ensureSecret();
  await writeKey(SESSION_KEY, await encryptJson(next, secret));
}

export async function clearProfile(): Promise<void> {
  await deleteKey(PROFILE_KEY);
}

export async function clearSessions(): Promise<void> {
  await deleteKey(SESSION_KEY);
}

export async function setItem<T>(key: string, value: T): Promise<void> {
  await writeKey(key, value);
}

export async function getItem<T>(key: string): Promise<T | null> {
  const entry = await readKey<T>(key);
  return entry?.value ?? null;
}

// ── Multiple Profiles ─────────────────────────────────────────

export interface ProfileMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export async function getProfileMetas(): Promise<ProfileMeta[]> {
  const entry = await readKey<ProfileMeta[]>(PROFILES_KEY);
  return entry?.value ?? [];
}

export async function saveProfileMeta(meta: ProfileMeta): Promise<void> {
  const metas = await getProfileMetas();
  const existing = metas.findIndex(m => m.id === meta.id);
  if (existing >= 0) {
    metas[existing] = { ...meta, updatedAt: Date.now() };
  } else {
    metas.push({ ...meta, createdAt: Date.now(), updatedAt: Date.now() });
  }
  await writeKey(PROFILES_KEY, metas.slice(0, 10)); // max 10 profiles
}

export async function deleteProfileMeta(id: string): Promise<void> {
  const metas = await getProfileMetas();
  const filtered = metas.filter(m => m.id !== id);
  await writeKey(PROFILES_KEY, filtered);
}

const ACTIVE_PROFILE_KEY = 'activeProfileId';

export async function getActiveProfileId(): Promise<string | null> {
  const entry = await readKey<string>(ACTIVE_PROFILE_KEY);
  return entry?.value ?? null;
}

export async function setActiveProfileId(id: string): Promise<void> {
  await writeKey(ACTIVE_PROFILE_KEY, id);
}

export async function getProfiles(): Promise<ProfileRecord[]> {
  const metas = await getProfileMetas();
  const profiles: ProfileRecord[] = [];
  for (const meta of metas) {
    const key = `profile:${meta.id}`;
    const entry = await readKey<string>(key);
    if (entry?.value) {
      try {
        const secret = await ensureSecret();
        const saved = await decryptJson<Partial<ProfileRecord>>(entry.value, secret);
        // Same stored-wins hydration as the primary profile — no demo value injection.
        const hydrated = hydrateProfile(saved, meta.id);
        profiles.push(validateProfileRecord(hydrated) ?? createEmptyProfile());
      } catch {
        profiles.push(createEmptyProfile());
      }
    }
  }
  return profiles;
}

export async function saveProfileForId(id: string, profile: ProfileRecord): Promise<void> {
  const secret = await ensureSecret();
  const encrypted = await encryptJson(profile, secret);
  await writeKey(`profile:${id}`, encrypted);
  await saveProfileMeta({ id, name: profile.fullName || 'Untitled', createdAt: Date.now(), updatedAt: Date.now() });
}

/**
 * Read, decrypt, hydrate and validate a profile stored under `profile:<id>`.
 * This is the ONLY correct way to load a stored profile by id — raw getItem reads
 * return the ENCRYPTED envelope, not a ProfileRecord (the dormant multi-profile
 * background path used to do exactly that bug). Stored values always win; the
 * skeleton only fills structurally missing keys; no demo values exist.
 */
export async function getProfileById(id: string): Promise<ProfileRecord | null> {
  const entry = await readKey<string>(`profile:${id}`);
  if (!entry?.value) return null;
  try {
    const secret = await ensureSecret();
    const saved = await decryptJson<Partial<ProfileRecord>>(entry.value, secret);
    const hydrated = hydrateProfile(saved, id);
    return validateProfileRecord(hydrated);
  } catch {
    return null;
  }
}

export async function deleteProfileForId(id: string): Promise<void> {
  await deleteKey(`profile:${id}`);
  await deleteProfileMeta(id);
  // If active profile was deleted, fall back to default
  const activeId = await getActiveProfileId();
  if (activeId === id) {
    await setActiveProfileId('');
  }
}

export async function importProfiles(json: string): Promise<number> {
  const data = JSON.parse(json) as { profiles?: ProfileRecord[]; metas?: ProfileMeta[] };
  if (!data.profiles?.length) return 0;
  const secret = await ensureSecret();
  let count = 0;
  for (const p of data.profiles) {
    const id = p.id || crypto.randomUUID();
    // SECURITY: scrub machine credentials so an imported bundle never re-injects keys.
    const scrubbed = scrubProfileSecrets(p) as ProfileRecord;
    const encrypted = await encryptJson(scrubbed, secret);
    await writeKey(`profile:${id}`, encrypted);
    await saveProfileMeta({ id, name: scrubbed.fullName || 'Untitled', createdAt: Date.now(), updatedAt: Date.now() });
    count++;
  }
  return count;
}
