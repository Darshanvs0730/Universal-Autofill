import type { CanonicalField, FieldContext } from '../shared/types';
import { lookupSemanticNode } from './semanticGraph';

export type FieldIntent =
  | 'identity'
  | 'contact'
  | 'location'
  | 'authorization'
  | 'compensation'
  | 'availability'
  | 'experience'
  | 'consent'
  | 'choice'
  | 'custom'
  | 'unknown';

export function classifyIntent(context: FieldContext): FieldIntent {
  const text = [context.label, context.placeholder, context.ariaLabel, context.nearbyText, context.sectionHeading].filter(Boolean).join(' ');
  const node = lookupSemanticNode(text);
  if (node) {
    if (node.canonicalField.startsWith('contact.')) return 'contact';
    if (node.canonicalField.startsWith('address.')) return 'location';
    if (node.canonicalField.startsWith('personal.')) return 'identity';
    if (node.canonicalField.startsWith('preferences.salary')) return 'compensation';
    if (node.canonicalField.startsWith('preferences.noticePeriod')) return 'availability';
    if (node.canonicalField === 'experience.years') return 'experience';
    if (node.canonicalField.startsWith('workAuthorization.') || node.canonicalField.startsWith('visaStatus.')) return 'authorization';
    if (node.canonicalField === 'employment.previousEmployer') return 'authorization';
    if (node.canonicalField === 'consent.generic') return 'consent';
    if (node.canonicalField === 'custom.answer') return 'custom';
    return 'identity';
  }

  const normalized = text.toLowerCase();
  if (/salary|compensation|pay|rate|ctc|cost to company/.test(normalized)) return 'compensation';
  if (/availability|start date|notice period|when can you start/.test(normalized)) return 'availability';
  if (/authorize|authorization|visa|sponsorship|right to work|eligible|legally/.test(normalized)) return 'authorization';
  if (/years of experience|how many years|relevant experience/.test(normalized)) return 'experience';
  if (/i agree|consent|opt in|receive updates|receive alerts/.test(normalized)) return 'consent';
  if (/radio|checkbox|select|choose|select one|pick one/.test(normalized)) return 'choice';
  if (/tell us about yourself|why do you want|describe/.test(normalized)) return 'custom';
  return 'unknown';
}

export function intentToCanonical(intent: FieldIntent): CanonicalField | null {
  switch (intent) {
    case 'contact':
      return 'contact.email';
    case 'location':
      return 'address.currentLocation';
    case 'compensation':
      return 'preferences.salary';
    case 'availability':
      return 'preferences.noticePeriod';
    case 'authorization':
      return 'workAuthorization.eligible';
    case 'experience':
      return 'experience.years';
    case 'consent':
      return 'consent.generic';
    case 'custom':
      return 'custom.answer';
    default:
      return null;
  }
}
