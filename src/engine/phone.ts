/**
 * Generic phone country/dial-code handling.
 *
 * We must NEVER hardcode specific dial codes (e.g. 91/1). A leading dial code is only stripped
 * when the phone value carries an explicit "+NN" prefix. If there is no such prefix we return
 * the value unchanged so that ordinary local numbers keep all of their digits.
 */

/** Strip formatting (spaces, hyphens, parentheses) for downstream comparison / entry. */
export function stripPhoneFormatting(value: string): string {
  return value.replace(/[\s()-]+/g, '');
}

/**
 * Remove a leading country/dial code from a phone number ONLY when the number itself declares
 * one with an explicit "+" prefix (e.g. "+91 97412 32661" -> "9741232661", "+1 555 123 4567"
 * -> "5551234567"). Any dial code length of 1–4 digits is supported, so this is not tied to a
 * specific country. Numbers without a leading "+" are returned unchanged (digits preserved).
 */
export function stripLeadingDialCode(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^\+\s*(\d{1,4})[\s-]*(.*)$/);
  if (!match) {
    // No explicit country-code affordance in the value — preserve every digit.
    return value;
  }
  // Return the remainder (everything after the "+NN" prefix), preserving the caller's
  // subsequent formatting-strip step.
  return match[2];
}
