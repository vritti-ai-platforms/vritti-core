import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// VAT number: 10 digits starting with 4, as SARS documents it; some of SARS's own examples fail the check digit, so
// only the shape is checked
export const zaVat = defineFormat({
  code: 'VAT',
  country: 'ZA',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '4000000000',
  droppedPrefixes: ['ZA'],
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return number[0] === '4' ? null : fail(NumberErrorValues.COMPONENT, 'A South African VAT number starts with 4');
  },
});

// Income tax reference number: 10 digits starting 0, 1, 2, 3 or 9, with a Luhn check digit
export const zaTin = defineFormat({
  code: 'TIN',
  country: 'ZA',
  name: 'Tax reference number',
  kinds: [NumberKindValues.TAX_ID],
  example: '0001339050',
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (!'01239'.includes(number[0])) return fail(NumberErrorValues.COMPONENT);
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const ZA_FORMATS = [zaVat, zaTin];
