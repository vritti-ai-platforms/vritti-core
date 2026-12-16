import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// VAT number: 8 digits, not starting 0, weighted sum divisible by 37
export const mtVat = defineFormat({
  code: 'VAT',
  country: 'MT',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'MT11679112',
  prefix: 'MT',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [3, 4, 6, 7, 8, 9, 10, 1]) % 37 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const MT_FORMATS = [mtVat];
