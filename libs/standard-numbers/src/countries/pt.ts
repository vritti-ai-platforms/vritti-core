import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Número de Identificação Fiscal: 9 digits, not starting 0, a mod 11 check digit
export const ptVat = defineFormat({
  code: 'VAT',
  country: 'PT',
  name: 'VAT number',
  localName: 'NIF',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'PT501964843',
  prefix: 'PT',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    const check = mod(11 - weightedSum(number, [9, 8, 7, 6, 5, 4, 3, 2]), 11) % 10;
    return String(check) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const PT_FORMATS = [ptVat];
