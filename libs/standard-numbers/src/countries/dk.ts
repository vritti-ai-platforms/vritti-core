import { defineFormat, fail, isDigits, isValidDate, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// CVR number, the VAT number: 8 digits, not starting 0, weighted sum divisible by 11
export const dkVat = defineFormat({
  code: 'VAT',
  country: 'DK',
  name: 'VAT number',
  localName: 'CVR-nummer',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.COMPANY_ID],
  example: 'DK13585628',
  prefix: 'DK',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [2, 7, 6, 5, 4, 3, 2, 1]) % 11 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Birth year of a CPR number from its 2-digit year and the first digit of its serial
function cprBirthYear(number: string): number {
  const year = Number(number.slice(4, 6));
  const digit = Number(number[6]);
  if (digit <= 3) return 1900 + year;
  if (digit === 4 || digit === 9) return (year <= 36 ? 2000 : 1900) + year;
  return (year <= 57 ? 2000 : 1800) + year;
}

// CPR-nummer (personal identification number): the birth date DDMMYY and a 4-digit serial that gives the century;
// numbers given out since 2007 carry no check digit
export const cpr = defineFormat({
  code: 'CPR',
  country: 'DK',
  name: 'CPR number',
  localName: 'CPR-nummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '211062-5629',
  lengths: [10],
  display: (number) => `${number.slice(0, 6)}-${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const year = cprBirthYear(number);
    const month = Number(number.slice(2, 4));
    const day = Number(number.slice(0, 2));
    const born = isValidDate(year, month, day) && Date.UTC(year, month - 1, day) <= Date.now();
    return born ? null : fail(NumberErrorValues.COMPONENT);
  },
});

export const DK_FORMATS = [dkVat, cpr];
