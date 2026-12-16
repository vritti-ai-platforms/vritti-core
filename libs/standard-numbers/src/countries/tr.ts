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

// T.C. Kimlik No (identity number): 11 digits not starting 0, the tenth and eleventh check digits
export const tckn = defineFormat({
  code: 'TCKN',
  country: 'TR',
  name: 'Identity number',
  localName: 'T.C. Kimlik No',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '10010405214',
  lengths: [11],
  check: (number) => {
    if (!/^[1-9]\d{10}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const digits = [...number].map(Number);
    const odd = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];
    const even = digits[1] + digits[3] + digits[5] + digits[7];
    const tenth = mod(odd * 7 - even, 10);
    const eleventh = digits.slice(0, 10).reduce((sum, digit) => sum + digit, 0) % 10;
    return tenth === digits[9] && eleventh === digits[10] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const TR_FORMATS = [vkn, tckn];
