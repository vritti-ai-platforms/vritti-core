import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Momsregistreringsnummer: the 10-digit organisation number (Luhn) followed by 01
export const seVat = defineFormat({
  code: 'VAT',
  country: 'SE',
  name: 'VAT number',
  localName: 'Momsregistreringsnummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'SE123456789701',
  prefix: 'SE',
  lengths: [12],
  check: (number) => {
    if (!isDigits(number) || !number.endsWith('01')) return fail(NumberErrorValues.FORMAT);
    return isValidLuhn(number.slice(0, 10)) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const SE_FORMATS = [seVat];
