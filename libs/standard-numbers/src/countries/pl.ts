import { defineFormat, fail, isDigits, isValidDate, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Numer Identyfikacji Podatkowej: 10 digits, the last completing a weighted sum divisible by 11
export const plVat = defineFormat({
  code: 'VAT',
  country: 'PL',
  name: 'VAT number',
  localName: 'NIP',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'PL8567346215',
  prefix: 'PL',
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const valid = mod(weightedSum(number, [6, 5, 7, 2, 3, 4, 5, 6, 7, -1]), 11) === 0;
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Birth century by the twenties the month of a PESEL is moved up by
const PESEL_CENTURIES = [1900, 2000, 2100, 2200, 1800];

// PESEL (personal number): the birth date YYMMDD, the century added to the month (+80 1800s, +20 2000s, …), a 4-digit
// serial and a check digit
export const pesel = defineFormat({
  code: 'PESEL',
  country: 'PL',
  name: 'PESEL',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '44051401359',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const month = Number(number.slice(2, 4));
    const year = PESEL_CENTURIES[Math.floor(month / 20)] + Number(number.slice(0, 2));
    if (!isValidDate(year, month % 20, Number(number.slice(4, 6)))) return fail(NumberErrorValues.COMPONENT);
    const check = mod(10 - weightedSum(number, [1, 3, 7, 9, 1, 3, 7, 9, 1, 3]), 10);
    return String(check) === number[10] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// REGON (business register number): 9 digits for an entity, 14 for one of its local units, each with a check digit
export const regon = defineFormat({
  code: 'REGON',
  country: 'PL',
  name: 'REGON',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '123456785',
  lengths: [9, 14],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const entity = String((weightedSum(number, [8, 9, 2, 3, 4, 5, 6, 7]) % 11) % 10) === number[8];
    const unit =
      number.length === 9 ||
      String((weightedSum(number, [2, 4, 8, 5, 0, 9, 7, 3, 6, 1, 2, 4, 8]) % 11) % 10) === number[13];
    return entity && unit ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const PL_FORMATS = [plVat, pesel, regon];
