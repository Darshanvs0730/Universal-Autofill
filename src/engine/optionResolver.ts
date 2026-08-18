import type { ProfileRecord } from '../shared/types';
import { normalizeSemantic } from './semanticGraph';

export type OptionMatch = {
  value: string;
  confidence: number;
  reason: string;
};

function normalizedOptions(options: string[]) {
  return options.map((option) => ({ raw: option, normalized: normalizeSemantic(option) }));
}

function findBest(options: string[], answers: string[]): OptionMatch | null {
  const normalized = normalizedOptions(options);
  let best: OptionMatch | null = null;

  for (const answer of answers) {
    const target = normalizeSemantic(answer);
    if (!target) continue;

    for (const option of normalized) {
      if (!option.normalized) continue;
      if (option.normalized === target) {
        return { value: option.raw, confidence: 0.99, reason: 'exact' };
      }
      if (option.normalized.includes(target) || target.includes(option.normalized)) {
        const confidence = Math.max(0.72, Math.min(0.92, (target.length && option.normalized.length ? Math.min(target.length, option.normalized.length) / Math.max(target.length, option.normalized.length) : 0.8) + 0.15));
        if (!best || confidence > best.confidence) {
          best = { value: option.raw, confidence, reason: 'partial' };
        }
      }
    }
  }

  return best;
}

function inferBoolean(options: string[], answers: string[]): OptionMatch | null {
  const normalized = normalizedOptions(options);
  if (!normalized.length) return null;

  const yesLike = ['yes', 'true', 'eligible', 'authorized', 'allowed'];
  const noLike = ['no', 'false', 'not eligible', 'unauthorized', 'not allowed', 'require sponsorship'];

  const joined = answers.map(normalizeSemantic).join(' ');
  if (!joined) return null;

  const hasYes = yesLike.some((term) => joined.includes(term));
  const hasNo = noLike.some((term) => joined.includes(term));
  if (hasYes === hasNo) return null;

  const target = hasYes ? yesLike : noLike;
  const best = findBest(options, target);
  if (best) return best;

  const fallback = normalized.find((option) => target.some((term) => option.normalized.includes(term) || term.includes(option.normalized)));
  return fallback ? { value: fallback.raw, confidence: 0.86, reason: 'boolean-infer' } : null;
}

export function resolveChoice(options: string[], profile: ProfileRecord, candidates: string[], canonicalField?: string) {
  const direct = findBest(options, candidates);
  if (direct) return direct;

  const authFields = ['workAuthorization.eligible', 'visaStatus.required'];
  const profileBoolAnswers = [...candidates];
  
  if (canonicalField && authFields.includes(canonicalField)) {
    profileBoolAnswers.push(profile.workAuthorization ?? '');
    profileBoolAnswers.push(profile.visaStatus ?? '');
  }

  const booleanFromProfile = inferBoolean(options, profileBoolAnswers);
  if (booleanFromProfile) return booleanFromProfile;

  return null;
}
