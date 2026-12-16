import { luhnModNChecksum } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Umsatzsteuer-Identifikationsnummer: U, 7 digits and a Luhn-based check digit
export const atVat = defineFormat({
  code: 'VAT',
  country: 'AT',
  name: 'VAT number',
  localName: 'UID-Nummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'ATU13585627',
  prefix: 'AT',
  lengths: [9],
  check: (number) => {
    if (!/^U\d{8}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const check = mod(6 - luhnModNChecksum(number.slice(1, 8), '0123456789'), 10);
    return String(check) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Firmenbuchnummer (company register number): up to 6 digits and a check letter, written after FN
export const atFn = defineFormat({
  code: 'FN',
  country: 'AT',
  name: 'Company register number',
  localName: 'Firmenbuchnummer',
  kinds: [NumberKindValues.COMPANY_ID],
  example: 'FN 122119m',
  lengths: [2, 3, 4, 5, 6, 7],
  droppedPrefixes: ['FN'],
  display: (number) => `FN ${number.slice(0, -1)}${number.slice(-1).toLowerCase()}`,
  check: (number) => {
    if (!/^\d{1,6}[A-Z]$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const digits = number.slice(0, -1).padStart(6, '0');
    const letter = 'ABDFGHIKMPSTVWXYZ'[weightedSum(digits, [6, 4, 14, 15, 10, 1]) % 17];
    return letter === number.slice(-1) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Versicherungsnummer (social security number): a 3-digit serial, a check digit and usually the birth date DDMMYY
export const atSvnr = defineFormat({
  code: 'SVNR',
  country: 'AT',
  name: 'Social security number',
  localName: 'Versicherungsnummer',
  kinds: [NumberKindValues.PERSON_ID],
  example: '1237 010180',
  lengths: [10],
  display: (number) => `${number.slice(0, 4)} ${number.slice(4)}`,
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    const check = weightedSum(number, [3, 7, 9, 0, 5, 8, 4, 2, 1, 6]) % 11;
    return String(check) === number[3] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const AT_FORMATS = [atVat, atFn, atSvnr];
