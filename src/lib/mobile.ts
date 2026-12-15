export const MIN_MOBILE_DIGITS = 7;
export const MAX_MOBILE_DIGITS = 15;
export const MAX_MOBILE_LENGTH = 22;

export const MOBILE_NUMBER_REGEX =
  /^(?=(?:\D*\d){7,15}\D*$)\+?(?:\d+(?:[\s.-]\d+)*|\(\d+(?:[\s.-]\d+)*\)(?:[\s.-]?\d+(?:[\s.-]\d+)*)?)(?:[\s.-]?\(\d+(?:[\s.-]\d+)*\)(?:[\s.-]?\d+(?:[\s.-]\d+)*)?)*$/;

export const MOBILE_NUMBER_ERROR =
  "Mobile number must contain 7 to 15 digits and may only use country phone symbols (+, spaces, -, (), .).";

/**
 * Filters live input to characters used in international mobile numbers:
 * digits 0-9 (capped at 15 per ITU-T E.164), optional leading '+', spaces, '-', '(', ')', and '.'.
 */
export function sanitizeMobileInput(raw: string): string {
  const cleaned = raw
    .replace(/\u00A0/g, " ")
    .replace(/[^\d+ ().\-]/g, "")
    .trimStart()
    .replace(/(?!^)\+/g, "");

  let digits = 0;
  let capped = "";
  for (const ch of cleaned) {
    if (ch >= "0" && ch <= "9") {
      if (digits >= MAX_MOBILE_DIGITS) continue;
      digits += 1;
    }
    capped += ch;
  }
  return capped.slice(0, MAX_MOBILE_LENGTH);
}

export function normalizeMobileNumber(value: string): string {
  return sanitizeMobileInput(value).trim().replace(/\s+/g, " ");
}

export function validateMobileNumber(value: string): string | null {
  const normalized = normalizeMobileNumber(value);
  if (!normalized) return null;
  return MOBILE_NUMBER_REGEX.test(normalized) ? null : MOBILE_NUMBER_ERROR;
}
