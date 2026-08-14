export function normalizeChoice(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

export function isYesNoChoice(options?: string[]) {
  if (!options?.length) return false;
  const normalized = options.map(normalizeChoice);
  return normalized.some((option) => ['yes', 'no', 'true', 'false'].includes(option));
}
