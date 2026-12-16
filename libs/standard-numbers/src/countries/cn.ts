import { defineFormat, fail, isDigits, mod } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Digits and letters without I, O, Z, S and V
const ALPHABET = '0123456789ABCDEFGHJKLMNPQRTUWXY';

const WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];

// Unified Social Credit Code (统一社会信用代码), also the taxpayer number: 18 characters, the last a mod 31 check
export const uscc = defineFormat({
  code: 'USCC',
  country: 'CN',
  name: 'Unified Social Credit Code',
  localName: '统一社会信用代码',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID, NumberKindValues.COMPANY_ID],
  example: '91110000600037341L',
  lengths: [18],
  check: (number) => {
    if (!isDigits(number.slice(0, 8)) || ![...number.slice(8)].every((character) => ALPHABET.includes(character))) {
      return fail(NumberErrorValues.FORMAT);
    }
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += ALPHABET.indexOf(number[i]) * WEIGHTS[i];
    return ALPHABET[mod(31 - sum, 31)] === number[17] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const CN_FORMATS = [uscc];
