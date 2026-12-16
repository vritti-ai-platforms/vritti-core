import { defineFormat, fail, isDigits, isValidDate, mod, type NumberRefusal, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Checks a Czech or Slovak birth number (rodné číslo): birth date, then a check digit on the 10-digit numbers given
// out since 1954
export function birthNumberRefusal(number: string): NumberRefusal | null {
  let year = 1900 + Number(number.slice(0, 2));
  const month = (Number(number.slice(2, 4)) % 50) % 20;
  const day = Number(number.slice(4, 6));
  if (number.length === 9) {
    if (year >= 1980) year -= 100;
    if (year > 1953) return fail(NumberErrorValues.LENGTH);
  } else if (year < 1954) {
    year += 100;
  }
  if (!isValidDate(year, month, day)) return fail(NumberErrorValues.COMPONENT);
  if (number.length === 10 && String((Number(number.slice(0, 9)) % 11) % 10) !== number[9]) {
    return fail(NumberErrorValues.CHECKSUM);
  }
  return null;
}

// Check digit of a legal entity's 8-digit number
function legalCheckDigit(payload: string): string {
  const check = mod(11 - weightedSum(payload, [8, 7, 6, 5, 4, 3, 2]), 11);
  return String((check || 1) % 10);
}

// Check digit of a 9-digit number of a person without a birth number (starting 6)
function specialCheckDigit(payload: string): string {
  const check = weightedSum(payload, [8, 7, 6, 5, 4, 3, 2]) % 11;
  return String(mod(8 - mod(10 - check, 11), 10));
}

// Daňové identifikační číslo: 8 digits for legal entities, a birth number for persons, 9 digits starting 6 otherwise
export const czVat = defineFormat({
  code: 'VAT',
  country: 'CZ',
  name: 'VAT number',
  localName: 'DIČ',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'CZ25123891',
  prefix: 'CZ',
  lengths: [8, 9, 10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (number.length === 8) {
      if (number.startsWith('9')) return fail(NumberErrorValues.COMPONENT);
      return legalCheckDigit(number.slice(0, 7)) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
    }
    if (number.length === 9 && number.startsWith('6')) {
      return specialCheckDigit(number.slice(1, 8)) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
    }
    return birthNumberRefusal(number);
  },
});

// Rodné číslo (birth number): the birth date YYMMDD, women's month plus 50, a serial and since 1954 a check digit
export const czRc = defineFormat({
  code: 'RC',
  country: 'CZ',
  name: 'Birth number',
  localName: 'Rodné číslo',
  kinds: [NumberKindValues.PERSON_ID],
  example: '710319/2745',
  lengths: [9, 10],
  display: (number) => `${number.slice(0, 6)}/${number.slice(6)}`,
  check: (number) => (isDigits(number) ? birthNumberRefusal(number) : fail(NumberErrorValues.FORMAT)),
});

// Identifikační číslo osoby (company ID): a legal entity's 8 digits with a check digit
export const czIco = defineFormat({
  code: 'ICO',
  country: 'CZ',
  name: 'Company ID',
  localName: 'IČO',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '25123891',
  lengths: [8],
  normalize: (number) => (/^\d{1,7}$/.test(number) ? number.padStart(8, '0') : number),
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return legalCheckDigit(number.slice(0, 7)) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const CZ_FORMATS = [czVat, czRc, czIco];
