/** Normalize optional mobile/telephone contact without silently changing local leading zeroes. */
export const CONTACT_PREFERENCES = ["none", "email", "phone", "both"] as const;
export type ContactPreference = (typeof CONTACT_PREFERENCES)[number];

export function normalizePhone(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\s()-]/g, "")
    .trim();
}

export function validPhone(value: string): boolean {
  return /^\+?[0-9]{9,15}$/.test(normalizePhone(value));
}
