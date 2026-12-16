import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Enterprise number, the VAT number: 10 digits starting 0 or 1, the last two making the rest divisible by 97
export const beVat = defineFormat({
  code: 'VAT',
  country: 'BE',
  name: 'VAT number',
  localName: 'Ondernemingsnummer / Numéro d’entreprise',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.COMPANY_ID],
  example: 'BE0428759497',
  prefix: 'BE',
  lengths: [10],
  normalize: (number) => {
    const opened = number.startsWith('(0)') ? `0${number.slice(3)}` : number;
    return opened.length === 9 ? `0${opened}` : opened;
  },
  check: (number) => {
    if (!isDigits(number) || Number(number) === 0) return fail(NumberErrorValues.FORMAT);
    if (number[0] !== '0' && number[0] !== '1') return fail(NumberErrorValues.COMPONENT);
    const valid = (Number(number.slice(0, 8)) + Number(number.slice(8))) % 97 === 0;
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// National number (Rijksregisternummer): the birth date YYMMDD, a 3-digit counter and 2 check digits, 97 minus the
// first nine modulo 97, with a 2 in front of them for people born since 2000
export const beNn = defineFormat({
  code: 'NN',
  country: 'BE',
  name: 'National number',
  localName: 'Rijksregisternummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '85.07.30-033.28',
  lengths: [11],
  display: (number) =>
    `${number.slice(0, 2)}.${number.slice(2, 4)}.${number.slice(4, 6)}-${number.slice(6, 9)}.${number.slice(9)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (Number(number.slice(2, 4)) > 12 || Number(number.slice(4, 6)) > 31) return fail(NumberErrorValues.COMPONENT);
    const check = Number(number.slice(9));
    const valid =
      97 - (Number(number.slice(0, 9)) % 97) === check || 97 - (Number(`2${number.slice(0, 9)}`) % 97) === check;
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const BE_FORMATS = [beVat, beNn];
