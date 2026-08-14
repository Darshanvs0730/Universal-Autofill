import type { CanonicalField } from '../shared/types';

export type AliasEntry = {
  canonicalField: CanonicalField;
  aliases: string[];
};

const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const aliasCatalog: AliasEntry[] = [
  { canonicalField: 'personal.fullName', aliases: ['full name', 'legal name', 'name', 'your name', 'candidate name'] },
  { canonicalField: 'personal.firstName', aliases: ['first name', 'given name', 'forename', 'fname'] },
  { canonicalField: 'personal.lastName', aliases: ['last name', 'surname', 'family name', 'lname'] },
  { canonicalField: 'personal.middleName', aliases: ['middle name', 'middle initial', 'second name'] },
  { canonicalField: 'personal.preferredName', aliases: ['preferred name', 'preferred first name', 'nickname'] },
  { canonicalField: 'personal.title', aliases: ['title', 'salutation', 'prefix', 'honorific'] },
  { canonicalField: 'personal.gender', aliases: ['gender', 'sex', 'gender identity'] },
  { canonicalField: 'contact.email', aliases: ['email', 'email address', 'primary email', 'work email', 'personal email'] },
  { canonicalField: 'contact.phone', aliases: ['phone', 'mobile', 'cell', 'contact number', 'phone number', 'telephone', 'mobile number', 'work phone'] },
  { canonicalField: 'contact.phoneCountryCode', aliases: ['country code', 'region code', 'country region code', 'dialing code', 'phone code'] },
  { canonicalField: 'contact.linkedin', aliases: ['linkedin', 'linkedin url', 'linkedin profile', 'linked in'] },
  { canonicalField: 'contact.github', aliases: ['github', 'github url', 'github profile', 'github account', 'repository url'] },
  { canonicalField: 'contact.portfolio', aliases: ['portfolio', 'portfolio url', 'website', 'personal website'] },
  { canonicalField: 'contact.link1', aliases: ['link 1', 'link1', 'url 1', 'supporting link 1'] },
  { canonicalField: 'contact.link2', aliases: ['link 2', 'link2', 'url 2', 'supporting link 2'] },
  { canonicalField: 'contact.link3', aliases: ['link 3', 'link3', 'url 3', 'supporting link 3'] },
  { canonicalField: 'address.currentLocation', aliases: ['current location', 'location', 'residence', 'present address'] },
  { canonicalField: 'address.currentCity', aliases: ['current city', 'city', 'city or town', 'town', 'living in'] },
  { canonicalField: 'address.country', aliases: ['country', 'country of residence', 'country region'] },
  { canonicalField: 'address.line1', aliases: ['address line 1', 'address 1', 'street address', 'street'] },
  { canonicalField: 'address.line2', aliases: ['address line 2', 'address 2', 'apt suite', 'apartment'] },
  { canonicalField: 'address.line3', aliases: ['address line 3', 'address 3'] },
  { canonicalField: 'address.pinCode', aliases: ['pin code', 'zip code', 'postal code', 'postcode', 'zip', 'pin'] },
  { canonicalField: 'address.state', aliases: ['state', 'province', 'region', 'state province'] },
  { canonicalField: 'preferences.salary', aliases: ['salary', 'expected salary', 'compensation', 'salary expectations', 'expected ctc', 'ctc', 'cost to company'] },
  { canonicalField: 'preferences.noticePeriod', aliases: ['notice period', 'availability', 'start date'] },
  { canonicalField: 'preferences.workMode', aliases: ['work mode', 'remote', 'hybrid', 'on site', 'onsite'] },
  { canonicalField: 'experience.years', aliases: ['years of experience', 'how many years', 'relevant experience', 'years of relevant experience', 'years experience'] },
  { canonicalField: 'workAuthorization.eligible', aliases: ['work authorization', 'authorized to work', 'eligible to work', 'legally eligible', 'full time basis'] },
  { canonicalField: 'visaStatus.required', aliases: ['visa sponsorship', 'sponsorship', 'require sponsorship', 'employment visa', 'need visa'] },
  { canonicalField: 'employment.previousEmployer', aliases: ['previously worked for', 'worked for this company', 'former employer', 'previously employed'] },
  { canonicalField: 'consent.generic', aliases: ['i agree', 'i consent', 'agree to receive', 'opt in', 'receive updates', 'receive alerts'] },
  { canonicalField: 'custom.answer', aliases: ['why do you want to work here', 'tell us about yourself', 'describe a challenge', 'why should we hire you'] },
];

export function lookupCanonicalField(text: string): CanonicalField | null {
  const normalized = normalize(text);
  for (const entry of aliasCatalog) {
    if (entry.aliases.some((alias) => normalized === normalize(alias) || normalized.includes(normalize(alias)))) {
      return entry.canonicalField;
    }
  }
  return null;
}
