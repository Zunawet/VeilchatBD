export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Pragmatic check (Firebase does the real validation): one @, a dot in the domain, no spaces. */
export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
