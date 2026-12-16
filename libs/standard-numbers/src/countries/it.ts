import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Partita IVA: 7-digit company number, 3-digit province office, Luhn check digit
export const itVat = defineFormat({
  code: 'VAT',
  country: 'IT',
  name: 'VAT number',
  localName: 'Partita IVA',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'IT00743110157',
  prefix: 'IT',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number) || Number(number.slice(0, 7)) === 0) return fail(NumberErrorValues.FORMAT);
    const office = number.slice(7, 10);
    if (!((office >= '001' && office <= '100') || ['120', '121', '888', '999'].includes(office))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const IT_FORMATS = [itVat];
