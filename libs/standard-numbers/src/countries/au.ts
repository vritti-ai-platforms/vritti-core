import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Australian Business Number: 11 digits, the first two check digits over the other nine (mod 89); also the GST
// registration
export const abn = defineFormat({
  code: 'ABN',
  country: 'AU',
  name: 'ABN',
  localName: 'Australian Business Number',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.COMPANY_ID],
  example: '83 914 571 673',
  lengths: [11],
  display: (number) => `${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 8)} ${number.slice(8)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const sum = -weightedSum(number.slice(2), [3, 5, 7, 9, 11, 13, 15, 17, 19]);
    return String(11 + mod(sum - 1, 89)) === number.slice(0, 2) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const AU_FORMATS = [abn];
