import { defineFormat, fail, isDigits, isValidDate, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';
import { balticCheckDigit } from './lt.ts';

// Käibemaksukohustuslase number: 9 digits, weighted sum divisible by 10
export const eeVat = defineFormat({
  code: 'VAT',
  country: 'EE',
  name: 'VAT number',
  localName: 'KMKR number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'EE100594102',
  prefix: 'EE',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [3, 7, 1, 3, 7, 1, 3, 7, 1]) % 10 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Birth century by a personal identification code's first digit (sex and century)
const IK_CENTURIES: Record<string, number> = { 1: 1800, 2: 1800, 3: 1900, 4: 1900, 5: 2000, 6: 2000 };

// Isikukood (personal identification code): sex and century, the birth date YYMMDD, a 3-digit serial and a check
// digit
export const isikukood = defineFormat({
  code: 'IK',
  country: 'EE',
  name: 'Personal identification code',
  localName: 'Isikukood',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '36805280109',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const century = IK_CENTURIES[number[0]];
    const year = century + Number(number.slice(1, 3));
    if (!century || !isValidDate(year, Number(number.slice(3, 5)), Number(number.slice(5, 7)))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    return balticCheckDigit(number.slice(0, 10)) === number[10] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Registrikood (registry code): an organisation's 8 digits, the first giving its register (1 companies, 7 state
// bodies, 8 non-profits, 9 foundations), and a check digit
export const registrikood = defineFormat({
  code: 'REGISTRIKOOD',
  country: 'EE',
  name: 'Registry code',
  localName: 'Registrikood',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '10137319',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (!'1789'.includes(number[0])) return fail(NumberErrorValues.COMPONENT);
    return balticCheckDigit(number.slice(0, 7)) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const EE_FORMATS = [eeVat, isikukood, registrikood];
