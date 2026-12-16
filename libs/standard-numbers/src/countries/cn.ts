import { defineFormat, fail, isDigits, isValidDate, mod } from '../define.ts';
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

// Resident identity card number: the 6-digit area code, the birth date YYYYMMDD, a 3-digit serial and an ISO 7064
// Mod 11-2 check character (X for 10)
export const ric = defineFormat({
  code: 'RIC',
  country: 'CN',
  name: 'Resident ID number',
  localName: '居民身份证号码',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '360426199101010071',
  lengths: [18],
  check: (number) => {
    if (!/^[1-9]\d{16}[\dX]$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const year = Number(number.slice(6, 10));
    if (!isValidDate(year, Number(number.slice(10, 12)), Number(number.slice(12, 14)))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += Number(number[i]) * (2 ** (17 - i) % 11);
    const check = mod(12 - sum, 11);
    return (check === 10 ? 'X' : String(check)) === number[17] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const CN_FORMATS = [uscc, ric];
