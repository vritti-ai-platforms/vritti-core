import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Numéro de TVA: 6 digits and two check digits, their remainder modulo 89
export const luVat = defineFormat({
  code: 'VAT',
  country: 'LU',
  name: 'VAT number',
  localName: 'Numéro de TVA',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'LU15027442',
  prefix: 'LU',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const valid = String(Number(number.slice(0, 6)) % 89).padStart(2, '0') === number.slice(6);
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const LU_FORMATS = [luVat];
