import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// The VAT suffix in the four national languages
const VAT_SUFFIXES = ['MWST', 'TVA', 'IVA', 'TPV'];

// Tells whether 9 digits end in their mod 11 check digit
function isValidUidDigits(digits: string): boolean {
  return String(mod(11 - weightedSum(digits, [5, 4, 3, 2, 7, 6, 5, 4]), 11)) === digits[8];
}

// Groups 9 UID digits as -XXX.XXX.XXX
function displayUid(digits: string): string {
  return `-${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}`;
}

// Unternehmens-Identifikationsnummer: CHE and 9 digits with a mod 11 check digit
export const chUid = defineFormat({
  code: 'UID',
  country: 'CH',
  name: 'UID',
  localName: 'Unternehmens-Identifikationsnummer',
  kinds: [NumberKindValues.COMPANY_ID],
  example: 'CHE-100.155.212',
  prefix: 'CHE',
  lengths: [9],
  display: displayUid,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return isValidUidDigits(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// VAT number: the UID followed by MWST, TVA, IVA or TPV
export const chVat = defineFormat({
  code: 'VAT',
  country: 'CH',
  name: 'VAT number',
  localName: 'MWST-Nummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'CHE-107.787.577 MWST',
  prefix: 'CHE',
  lengths: [12, 13],
  display: (number) => `${displayUid(number.slice(0, 9))} ${number.slice(9)}`,
  check: (number) => {
    if (!isDigits(number.slice(0, 9))) return fail(NumberErrorValues.FORMAT);
    if (!VAT_SUFFIXES.includes(number.slice(9))) return fail(NumberErrorValues.COMPONENT);
    return isValidUidDigits(number.slice(0, 9)) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// AHV-Nummer (social security number): 756, 9 digits and an EAN-13 check digit
export const ahv = defineFormat({
  code: 'AHV',
  country: 'CH',
  name: 'AHV number',
  localName: 'AHV-Nummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '756.9217.0769.85',
  lengths: [13],
  display: (number) => `${number.slice(0, 3)}.${number.slice(3, 7)}.${number.slice(7, 11)}.${number.slice(11)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (!number.startsWith('756')) return fail(NumberErrorValues.COMPONENT, 'An AHV number starts with 756');
    const check = mod(-weightedSum(number, [1, 3, 1, 3, 1, 3, 1, 3, 1, 3, 1, 3]), 10);
    return String(check) === number[12] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const CH_FORMATS = [chVat, chUid, ahv];
