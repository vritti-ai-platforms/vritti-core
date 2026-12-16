import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

const LETTERS = 'WABCDEFGHIJKLMNOPQRSTUV';

// Check letter of 7 digits and an optional second letter
function checkLetter(digits: string, suffix: string): string {
  const padded = digits.padStart(7, '0');
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += (8 - i) * Number(padded[i]);
  return LETTERS[(sum + 9 * (suffix ? LETTERS.indexOf(suffix) : 0)) % 23];
}

// VAT number: 7 digits and a check letter (plus a second letter since 2013), or the old style of a digit, a letter
// or symbol, 5 digits and a check letter
export const ieVat = defineFormat({
  code: 'VAT',
  country: 'IE',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'IE6433435OA',
  prefix: 'IE',
  lengths: [8, 9],
  check: (number) => {
    if (!isDigits(number[0]) || !isDigits(number.slice(2, 7))) return fail(NumberErrorValues.FORMAT);
    if (![...number.slice(7)].every((character) => LETTERS.includes(character))) {
      return fail(NumberErrorValues.FORMAT);
    }
    let expected: string;
    if (isDigits(number.slice(0, 7))) expected = checkLetter(number.slice(0, 7), number.slice(8));
    else if ('ABCDEFGHIJKLMNOPQRSTUVWXYZ+*'.includes(number[1])) {
      expected = checkLetter(number.slice(2, 7) + number[0], '');
    } else return fail(NumberErrorValues.FORMAT);
    return expected === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// PPS number (Personal Public Service number): 7 digits, a check letter and since 2013 a second letter (A or B for
// people, H for others; W, T or X on older numbers, left out of the check)
export const pps = defineFormat({
  code: 'PPS',
  country: 'IE',
  name: 'PPS number',
  localName: 'Personal Public Service number',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '1234567FA',
  lengths: [8, 9],
  check: (number) => {
    if (!/^\d{7}[A-W][ABHTWX]?$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const suffix = number.length === 9 && 'ABH'.includes(number[8]) ? number[8] : '';
    return checkLetter(number.slice(0, 7), suffix) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const IE_FORMATS = [ieVat, pps];
