import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Tells whether a government department (GD, below 500) or health authority (HA, 500 up) number is in its range
function isInRange(kind: string, value: number): boolean {
  return (kind === 'GD' && value < 500) || (kind === 'HA' && value >= 500);
}

// VAT registration number: 9 digits (12 with a branch), GD or HA and 3 digits, or their 11-character form
export const gbVat = defineFormat({
  code: 'VAT',
  country: 'GB',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'GB980780684',
  prefix: 'GB',
  lengths: [5, 9, 11, 12],
  display: (number) =>
    number.length >= 9 && isDigits(number)
      ? [number.slice(0, 3), number.slice(3, 7), number.slice(7, 9), number.slice(9)].filter(Boolean).join(' ')
      : number,
  check: (number) => {
    if (number.length === 5) {
      if (!isDigits(number.slice(2))) return fail(NumberErrorValues.FORMAT);
      return isInRange(number.slice(0, 2), Number(number.slice(2))) ? null : fail(NumberErrorValues.COMPONENT);
    }
    if (number.length === 11) {
      if (number.slice(0, 6) !== 'GD8888' && number.slice(0, 6) !== 'HA8888') return fail(NumberErrorValues.FORMAT);
      if (!isDigits(number.slice(6))) return fail(NumberErrorValues.FORMAT);
      const value = Number(number.slice(6, 9));
      if (!isInRange(number.slice(0, 2), value)) return fail(NumberErrorValues.COMPONENT);
      return value % 97 === Number(number.slice(9)) ? null : fail(NumberErrorValues.CHECKSUM);
    }
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const sum = weightedSum(number, [8, 7, 6, 5, 4, 3, 2, 10, 1]) % 97;
    const valid = Number(number.slice(0, 3)) >= 100 ? [0, 42, 55].includes(sum) : sum === 0;
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Unique Taxpayer Reference: 10 digits, the first a check digit over the other nine
export const utr = defineFormat({
  code: 'UTR',
  country: 'GB',
  name: 'UTR',
  localName: 'Unique Taxpayer Reference',
  kinds: [NumberKindValues.TAX_ID],
  example: '19558 39661',
  lengths: [10],
  display: (number) => `${number.slice(0, 5)} ${number.slice(5)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const check = '21987654321'[weightedSum(number.slice(1), [6, 7, 8, 9, 10, 5, 4, 3, 2]) % 11];
    return check === number[0] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Prefixes HMRC never issues, beside letters left out of either place
const NINO_BLOCKED_PREFIXES = new Set(['BG', 'GB', 'KN', 'NK', 'NT', 'TN', 'ZZ']);

// National Insurance number: 2 prefix letters (never D, F, I, Q, U or V, nor O second), 6 digits and a suffix A–D
export const nino = defineFormat({
  code: 'NINO',
  country: 'GB',
  name: 'National Insurance number',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: 'AB 12 34 56 C',
  lengths: [9],
  display: (number) =>
    [number.slice(0, 2), number.slice(2, 4), number.slice(4, 6), number.slice(6, 8), number[8]].join(' '),
  check: (number) => {
    if (!/^[A-Z]{2}\d{6}[A-D]$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const prefix = number.slice(0, 2);
    if (!/^[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]$/.test(prefix) || NINO_BLOCKED_PREFIXES.has(prefix)) {
      return fail(NumberErrorValues.COMPONENT, `${prefix} is not a National Insurance number prefix`);
    }
    return null;
  },
});

// Company registration number at Companies House: 8 digits, or the register's 2 letters (SC Scotland, NI Northern
// Ireland, OC limited liability partnerships, …) and 6 digits
export const gbCrn = defineFormat({
  code: 'CRN',
  country: 'GB',
  name: 'Company number',
  localName: 'Company registration number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '00445790',
  lengths: [8],
  normalize: (number) => (/^\d{1,7}$/.test(number) ? number.padStart(8, '0') : number),
  check: (number) => (/^(\d{2}|[A-Z]{2}|R\d)\d{6}$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

export const GB_FORMATS = [gbVat, utr, nino, gbCrn];
