import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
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

export const PL_FORMATS = [plVat];
