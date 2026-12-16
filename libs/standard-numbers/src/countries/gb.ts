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

export const GB_FORMATS = [gbVat];
