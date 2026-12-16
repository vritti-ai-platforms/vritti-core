import { defineFormat, fail, isDigits, isValidDate, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Arvonlisäveronumero: 8 digits, weighted sum divisible by 11
export const fiVat = defineFormat({
  code: 'VAT',
  country: 'FI',
  name: 'VAT number',
  localName: 'ALV-numero',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'FI20774740',
  prefix: 'FI',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [7, 9, 10, 5, 8, 4, 2, 1]) % 11 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Birth century by a personal identity code's century sign
const HETU_CENTURIES: Record<string, number> = {
  '+': 1800,
  '-': 1900,
  U: 1900,
  V: 1900,
  W: 1900,
  X: 1900,
  Y: 1900,
  A: 2000,
  B: 2000,
  C: 2000,
  D: 2000,
  E: 2000,
  F: 2000,
};

const HETU_CHECK_CHARACTERS = '0123456789ABCDEFHJKLMNPRSTUVWXY';

// Henkilötunnus (personal identity code): the birth date DDMMYY, a century sign (+ 1800s, - or U–Y 1900s, A–F
// 2000s), a 3-digit serial from 002 (900 up temporary) and a check character; a dash taken out with the separators
// is put back
export const hetu = defineFormat({
  code: 'HETU',
  country: 'FI',
  name: 'Personal identity code',
  localName: 'Henkilötunnus',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '131052-308T',
  lengths: [11],
  normalize: (number) => (/^\d{9}[0-9A-Z]$/.test(number) ? `${number.slice(0, 6)}-${number.slice(6)}` : number),
  check: (number) => {
    if (!/^\d{6}[-+A-FU-Y]\d{3}[0-9A-Z]$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const year = HETU_CENTURIES[number[6]] + Number(number.slice(4, 6));
    if (!isValidDate(year, Number(number.slice(2, 4)), Number(number.slice(0, 2)))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    if (Number(number.slice(7, 10)) < 2) return fail(NumberErrorValues.COMPONENT);
    const check = HETU_CHECK_CHARACTERS[Number(number.slice(0, 6) + number.slice(7, 10)) % 31];
    return check === number[10] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Y-tunnus (business ID): 7 digits and a check digit
export const ytunnus = defineFormat({
  code: 'YTUNNUS',
  country: 'FI',
  name: 'Business ID',
  localName: 'Y-tunnus',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '2077474-0',
  lengths: [8],
  normalize: (number) => (/^\d{7}$/.test(number) ? number.padStart(8, '0') : number),
  display: (number) => `${number.slice(0, 7)}-${number[7]}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const remainder = weightedSum(number, [7, 9, 10, 5, 8, 4, 2]) % 11;
    if (remainder === 1) return fail(NumberErrorValues.CHECKSUM);
    return String(remainder === 0 ? 0 : 11 - remainder) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const FI_FORMATS = [fiVat, hetu, ytunnus];
