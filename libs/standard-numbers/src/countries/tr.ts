import { defineFormat, fail, isDigits, mod } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit over the first 9 digits, from the right: each (digit + position) mod 10, times 2 to the position,
// mod 9 (9 for a zero result)
function checkDigit(number: string): string {
  let sum = 0;
  for (let position = 1; position <= 9; position++) {
    const step = (Number(number[9 - position]) + position) % 10;
    if (step) sum += (step * 2 ** position) % 9 || 9;
  }
  return String(mod(10 - sum, 10));
}

// Vergi Kimlik Numarası: 10 digits with a check digit; also the VAT registration
export const vkn = defineFormat({
  code: 'VKN',
  country: 'TR',
  name: 'Tax number',
  localName: 'Vergi Kimlik Numarası',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: '4540536920',
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return checkDigit(number) === number[9] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const TR_FORMATS = [vkn];
