import { defineFormat, fail, isDigits, isValidDate, mod, weightedSum } from '../define.ts';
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

// Birth century of a national identity number from its individual number and 2-digit year
function fodselsnummerCentury(individual: number, year: number): number | null {
  if (individual < 500) return 1900;
  if (individual < 750 && year >= 54) return 1800;
  if (year < 40) return 2000;
  return individual >= 900 ? 1900 : null;
}

// Fødselsnummer (national identity number): the birth date DDMMYY (D-numbers add 40 to the day, H-numbers 40 to the
// month), a 3-digit individual number and 2 check digits
export const fodselsnummer = defineFormat({
  code: 'FNR',
  country: 'NO',
  name: 'National identity number',
  localName: 'Fødselsnummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '100487 45526',
  lengths: [11],
  display: (number) => `${number.slice(0, 6)} ${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const first = mod(-weightedSum(number, [3, 7, 6, 1, 8, 9, 4, 5, 2]), 11);
    const second = mod(-weightedSum(number, [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]), 11);
    if (String(first) !== number[9] || String(second) !== number[10]) return fail(NumberErrorValues.CHECKSUM);
    const year = Number(number.slice(4, 6));
    const century = fodselsnummerCentury(Number(number.slice(6, 9)), year);
    const day = Number(number.slice(0, 2)) % 40;
    const month = Number(number.slice(2, 4)) % 40;
    const born =
      century !== null &&
      isValidDate(century + year, month, day) &&
      Date.UTC(century + year, month - 1, day) <= Date.now();
    return born ? null : fail(NumberErrorValues.COMPONENT);
  },
});

export const NO_FORMATS = [noVat, noOrgnr, fodselsnummer];
