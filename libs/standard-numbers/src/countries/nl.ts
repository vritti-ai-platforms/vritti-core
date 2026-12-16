import { isValidMod97_10 } from '../algorithms/iso7064.ts';
import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Tells whether 9 digits are a valid citizen service number (BSN), the base of a sole trader's old VAT number
function isValidBsn(digits: string): boolean {
  return mod(weightedSum(digits, [9, 8, 7, 6, 5, 4, 3, 2]) - Number(digits[8]), 11) === 0;
}

// Btw-identificatienummer: 9 digits, B and 2 digits; checked as a BSN (older numbers) or with ISO 7064 Mod 97, 10
// over NL and the number (since 2020)
export const nlVat = defineFormat({
  code: 'VAT',
  country: 'NL',
  name: 'VAT number',
  localName: 'Btw-identificatienummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'NL004495445B01',
  prefix: 'NL',
  lengths: [12],
  normalize: (number) => (/^\d{1,9}B\d{2}$/.test(number) ? number.padStart(12, '0') : number),
  check: (number) => {
    const base = number.slice(0, 9);
    const suffix = number.slice(10);
    if (!isDigits(base) || Number(base) === 0 || !isDigits(suffix) || Number(suffix) === 0 || number[9] !== 'B') {
      return fail(NumberErrorValues.FORMAT);
    }
    return isValidBsn(base) || isValidMod97_10(`NL${number}`) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Burgerservicenummer (citizen service number): 9 digits passing the eleven test
export const bsn = defineFormat({
  code: 'BSN',
  country: 'NL',
  name: 'BSN',
  localName: 'Burgerservicenummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '1112.22.333',
  lengths: [9],
  normalize: (number) => (/^\d{8}$/.test(number) ? number.padStart(9, '0') : number),
  display: (number) => `${number.slice(0, 4)}.${number.slice(4, 6)}.${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number) || Number(number) === 0) return fail(NumberErrorValues.FORMAT);
    return isValidBsn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const NL_FORMATS = [nlVat, bsn];
