import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Australian Business Number: 11 digits, the first two check digits over the other nine (mod 89); also the GST
// registration
export const abn = defineFormat({
  code: 'ABN',
  country: 'AU',
  name: 'ABN',
  localName: 'Australian Business Number',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.COMPANY_ID],
  example: '83 914 571 673',
  lengths: [11],
  display: (number) => `${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 8)} ${number.slice(8)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const sum = -weightedSum(number.slice(2), [3, 5, 7, 9, 11, 13, 15, 17, 19]);
    return String(11 + mod(sum - 1, 89)) === number.slice(0, 2) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Tax File Number: 9 digits (8 on older numbers) whose weighted sum is a multiple of 11
export const tfn = defineFormat({
  code: 'TFN',
  country: 'AU',
  name: 'TFN',
  localName: 'Tax File Number',
  kinds: [NumberKindValues.TAX_ID],
  example: '123 456 782',
  lengths: [8, 9],
  display: (number) => number.replace(/(\d{3})(?=\d)/g, '$1 '),
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const weights = number.length === 9 ? [1, 4, 3, 7, 5, 8, 6, 9, 10] : [10, 7, 8, 4, 6, 3, 5, 1];
    return weightedSum(number, weights) % 11 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Australian Company Number: 8 digits and a check digit
export const acn = defineFormat({
  code: 'ACN',
  country: 'AU',
  name: 'ACN',
  localName: 'Australian Company Number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '004 085 616',
  lengths: [9],
  display: (number) => `${number.slice(0, 3)} ${number.slice(3, 6)} ${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const check = mod(-weightedSum(number, [8, 7, 6, 5, 4, 3, 2, 1]), 10);
    return String(check) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const AU_FORMATS = [abn, tfn, acn];
