import type { AutofillSession, ProfileRecord, StorageEnvelope } from '../shared/types';
import { decryptJson, encryptJson } from './encryption';

export function createEmptyProfile(): ProfileRecord {
  return {
    id: crypto.randomUUID(),
    fullName: 'Darshan V Sunkanur',
    firstName: 'Darshan',
    lastName: 'V Sunkanur',
    middleName: 'V',
    preferredName: 'Darshan',
    title: 'Mr.',
    gender: 'Male',
    email: 'darshansunkanur999@gmail.com',
    phone: '+91 97412 32661',
    linkedin: 'https://www.linkedin.com/in/darshan-v-s/',
    github: 'https://github.com/Darshanvs0730',
    portfolio: 'https://darshanvs-portfolio.vercel.app/',
    currentLocation: 'Bangalore',
    country: 'India',
    addressLine1: 'Near metro, 1st right cross road',
    addressLine2: 'Yelachenahalli',
    addressLine3: '',
    pinCode: '560078',
    state: 'Karnataka',
    salaryExpectation: 'As per company standards',
    noticePeriod: 'Immediate',
    workMode: 'Onsite',
    experienceLevel: 'Fresher',
    yearsOfExperience: '0',
    college: 'AlgoUniversity',
    degree: 'Computer Science',
    graduationYear: '2025',
    resumeUrl: 'https://docs.google.com/document/d/1resume',
    workAuthorization: 'Yes',
    visaStatus: 'No',
    ethnicity: 'Asian',
    veteranStatus: 'No',
    disabilityStatus: 'No',
    communicationConsent: true,
    highestQualification: 'Bachelors',
    tenthMarks: '90%',
    twelfthMarks: '85%',
    customAnswers: {},
    employmentHistory: [
      {
        employer: 'Test Yantra Software Solutions',
        jobTitle: 'Java full stack intern',
        startDate: '08/2025',
        endDate: '11/2025',
        description: 'Completed a Java Full Stack Development Internship at JSpiders, gaining hands-on experience in Core Java, JDBC, Servlets, Hibernate, Spring Boot, SQL, HTML, CSS, JavaScript, and basic React. Built backend applications, developed REST APIs, worked with relational databases, and strengthened problem-solving and object-oriented programming skills through practical projects and coding exercises.'
      }
    ],
    educationHistory: [
      {
        college: 'Jain College Of Engineering',
        degree: 'Bachelors',
        fieldOfStudy: 'computer science and engineering',
        gpa: '8.39',
        percentage: '83.9%',
        graduationYear: '2026',
        startDate: '12/2022',
        endDate: '06/2026'
      }
    ],
  };
}

const DB_NAME = 'universal-autofill';
const DB_VERSION = 1;
const PROFILE_KEY = 'profile';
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
  const defaults = createEmptyProfile();
  if (!entry?.value) return defaults;
  
  try {
    const secret = await ensureSecret();
    const saved = await decryptJson<Partial<ProfileRecord>>(entry.value, secret);
    // Per-key merge: saved values win (even if empty string), defaults fill genuinely missing keys.
    // customAnswers is the only object-typed field — deep merge it explicitly.
    const merged: ProfileRecord = {
      ...defaults,
      ...saved,
      id: saved.id || defaults.id,
      customAnswers: { ...defaults.customAnswers, ...(saved.customAnswers ?? {}) },
    };
    return merged;
  } catch {
    // Decryption failed (key mismatch, corrupted data). Return defaults so the
    // popup doesn't think the profile is missing entirely.
    return defaults;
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
