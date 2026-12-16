import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Arvonlisäveronumero: 8 digits, weighted sum divisible by 11
export const fiVat = defineFormat({
  code: 'VAT',
  country: 'FI',
  name: 'VAT number',
  localName: 'ALV-numero',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'FI20774740',
  prefix: 'FI',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [7, 9, 10, 5, 8, 4, 2, 1]) % 11 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const FI_FORMATS = [fiVat];
