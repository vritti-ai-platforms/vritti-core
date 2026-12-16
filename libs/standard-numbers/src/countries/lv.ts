import { defineFormat, fail, isDigits, isValidDate, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit of a personal code
function personalCheckDigit(payload: string): string {
  return String(((1 + weightedSum(payload, [10, 5, 8, 4, 2, 1, 6, 3, 7, 9])) % 11) % 10);
}

// PVN numurs: 11 digits; legal entities start above 3, persons use their personal code (new codes start 32, old
// codes with the birth date)
export const lvVat = defineFormat({
  code: 'VAT',
  country: 'LV',
  name: 'VAT number',
  localName: 'PVN numurs',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'LV40003521600',
  prefix: 'LV',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (number[0] > '3') {
      const valid = weightedSum(number, [9, 1, 4, 8, 3, 10, 2, 5, 7, 6, 1]) % 11 === 3;
      return valid ? null : fail(NumberErrorValues.CHECKSUM);
    }
    if (!number.startsWith('32')) {
      const year = Number(number.slice(4, 6)) + 1800 + Number(number[6]) * 100;
      if (!isValidDate(year, Number(number.slice(2, 4)), Number(number.slice(0, 2)))) {
        return fail(NumberErrorValues.COMPONENT);
      }
    }
    return personalCheckDigit(number.slice(0, 10)) === number[10] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const LV_FORMATS = [lvVat];
