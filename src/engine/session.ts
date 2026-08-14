import type { AutofillSession, AutofillFieldResult } from '../shared/types';

export function createSession(url: string, results: AutofillFieldResult[]): AutofillSession {
  return {
    sessionId: `session_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    url,
    createdAt: Date.now(),
    results,
  };
}

export function createEmptySession(url: string): AutofillSession {
  return createSession(url, []);
}
