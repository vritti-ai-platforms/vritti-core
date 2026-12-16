import { isValidMod11_10 } from '../algorithms/iso7064.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Osobni identifikacijski broj, also the VAT number: 11 digits, ISO 7064 Mod 11, 10
export const hrVat = defineFormat({
  code: 'VAT',
  country: 'HR',
  name: 'VAT number',
  localName: 'OIB',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'HR33392005961',
  prefix: 'HR',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return isValidMod11_10(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const HR_FORMATS = [hrVat];
