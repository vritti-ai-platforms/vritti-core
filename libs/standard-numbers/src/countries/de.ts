import { isValidMod11_10 } from '../algorithms/iso7064.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Umsatzsteuer-Identifikationsnummer: 9 digits, not starting 0, ISO 7064 Mod 11, 10
export const deVat = defineFormat({
  code: 'VAT',
  country: 'DE',
  name: 'VAT number',
  localName: 'USt-IdNr.',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'DE136695976',
  prefix: 'DE',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    return isValidMod11_10(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const DE_FORMATS = [deVat];
