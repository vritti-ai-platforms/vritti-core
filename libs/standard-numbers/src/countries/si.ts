import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Identifikacijska številka za DDV: 8 digits, not starting 0, a mod 11 check digit
export const siVat = defineFormat({
  code: 'VAT',
  country: 'SI',
  name: 'VAT number',
  localName: 'ID za DDV',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'SI50223054',
  prefix: 'SI',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    const check = 11 - (weightedSum(number, [8, 7, 6, 5, 4, 3, 2]) % 11);
    return String(check === 10 ? 0 : check) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const SI_FORMATS = [siVat];
