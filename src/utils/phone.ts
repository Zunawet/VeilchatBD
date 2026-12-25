import { getLocales } from 'expo-localization';
import { AsYouType, getCountryCallingCode, getExampleNumber, isValidPhoneNumber, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import examples from 'libphonenumber-js/mobile/examples';

import { COUNTRIES, type Country } from '@/data/countries';

/** ITU-T E.164: at most 15 digits including the country code. */
export const MAX_NATIONAL_DIGITS = 15;
const FIGMA_COUNTRY: CountryCode = 'GB';
/** Figma "Input" placeholder for the UK frame. */
const FIGMA_PLACEHOLDER = '00 0000 0000';

export function countryByCode(code: CountryCode): Country {
  return COUNTRIES.find((c) => c.code === code) ?? COUNTRIES.find((c) => c.code === FIGMA_COUNTRY) ?? COUNTRIES[0];
}

/** Device region (Settings → Language & region) if we know its dialling code, else the Figma default (UK). */
export function deviceCountry(): CountryCode {
  const region = getLocales()[0]?.regionCode?.toUpperCase();
  const hit = COUNTRIES.find((c) => c.code === region);
  return hit ? hit.code : FIGMA_COUNTRY;
}

/** Keep digits only; a leading trunk "0" is dropped so "01712…" and "1712…" are the same number. */
export function cleanNational(text: string): string {
  return text.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_NATIONAL_DIGITS);
}

/** As-you-type national grouping, without the trunk prefix ("1712-345678", "7400 123456"). */
export function formatNational(country: CountryCode, digits: string): string {
  if (!digits) return '';
  // International grouping without the "+code " prefix — national grouping needs the trunk "0" in some countries (BD).
  const dial = getCountryCallingCode(country);
  const typed = new AsYouType().input(`+${dial}${digits}`);
  return typed.replace(new RegExp(`^\\+${dial}\\s?`), '');
}

export function isValidNational(country: CountryCode, digits: string): boolean {
  return digits.length > 0 && isValidPhoneNumber(digits, country);
}

/** "+8801712345678" or null if not a valid number. */
export function toE164(country: CountryCode, digits: string): string | null {
  const p = parsePhoneNumberFromString(digits, country);
  return p && p.isValid() ? p.number : null;
}

/** Placeholder in the Figma style: example mobile number with every digit shown as 0. */
export function placeholderFor(country: CountryCode): string {
  if (country === FIGMA_COUNTRY) return FIGMA_PLACEHOLDER;
  const ex = getExampleNumber(country, examples);
  return ex ? formatNational(country, ex.nationalNumber).replace(/\d/g, '0') : FIGMA_PLACEHOLDER;
}

/** Figma display format "(+44) 7400 123456" for any E.164 number; anything unparsable passes through. */
export function formatPhoneDisplay(phone: string): string {
  const p = parsePhoneNumberFromString(phone.replace(/[()\s]/g, ''));
  if (!p) return phone;
  return `(+${p.countryCallingCode}) ${formatNational(p.country ?? FIGMA_COUNTRY, p.nationalNumber)}`;
}
