import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Tells whether 9 digits are an organisation number: weighted sum divisible by 11
function isValidOrgnr(digits: string): boolean {
  return isDigits(digits) && weightedSum(digits, [3, 2, 7, 6, 5, 4, 3, 2, 1]) % 11 === 0;
}

// Organisasjonsnummer: 9 digits with a mod 11 check digit
export const noOrgnr = defineFormat({
  code: 'ORGNR',
  country: 'NO',
  name: 'Organisation number',
  localName: 'Organisasjonsnummer',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '988 077 917',
  lengths: [9],
  display: (number) => `${number.slice(0, 3)} ${number.slice(3, 6)} ${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return isValidOrgnr(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// MVA number: the organisation number followed by MVA
export const noVat = defineFormat({
  code: 'VAT',
  country: 'NO',
  name: 'VAT number',
  localName: 'MVA-nummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'NO995525828MVA',
  prefix: 'NO',
  lengths: [12],
  check: (number) => {
    if (!isDigits(number.slice(0, 9)) || !number.endsWith('MVA')) return fail(NumberErrorValues.FORMAT);
    return isValidOrgnr(number.slice(0, 9)) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const NO_FORMATS = [noVat, noOrgnr];
