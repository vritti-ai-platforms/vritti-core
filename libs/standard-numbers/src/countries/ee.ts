import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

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

export const EE_FORMATS = [eeVat];
