import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Közösségi adószám: 8 digits, weighted sum divisible by 10
export const huVat = defineFormat({
  code: 'VAT',
  country: 'HU',
  name: 'VAT number',
  localName: 'Közösségi adószám',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'HU12892312',
  prefix: 'HU',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [9, 7, 3, 1, 9, 7, 3, 1]) % 10 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const HU_FORMATS = [huVat];
