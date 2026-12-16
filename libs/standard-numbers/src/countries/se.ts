import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits, isValidDate } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Momsregistreringsnummer: the 10-digit organisation number (Luhn) followed by 01
export const seVat = defineFormat({
  code: 'VAT',
  country: 'SE',
  name: 'VAT number',
  localName: 'Momsregistreringsnummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'SE123456789701',
  prefix: 'SE',
  lengths: [12],
  check: (number) => {
    if (!isDigits(number) || !number.endsWith('01')) return fail(NumberErrorValues.FORMAT);
    return isValidLuhn(number.slice(0, 10)) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Personnummer (personal identity number): the birth date YYMMDD (or YYYYMMDD), a 3-digit serial and a Luhn check
// digit; coordination numbers add 60 to the day, and + replaces the dash at 100
export const personnummer = defineFormat({
  code: 'PERSONNUMMER',
  country: 'SE',
  name: 'Personal identity number',
  localName: 'Personnummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '811228-9874',
  lengths: [10, 12],
  normalize: (number) => number.replace(/^(\d{6})\+(\d{4})$/, '$1$2'),
  display: (number) => `${number.slice(0, -4)}-${number.slice(-4)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const short = number.slice(-10);
    const month = Number(short.slice(2, 4));
    const day = Number(short.slice(4, 6)) % 60;
    const years =
      number.length === 12 ? [Number(number.slice(0, 4))] : [1900, 2000].map((c) => c + Number(short.slice(0, 2)));
    if (!years.some((year) => isValidDate(year, month, day))) return fail(NumberErrorValues.COMPONENT);
    return isValidLuhn(short) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Organisationsnummer (organisation number): 10 digits with a Luhn check digit, the third 2 or more
export const orgnr = defineFormat({
  code: 'ORGNR',
  country: 'SE',
  name: 'Organisation number',
  localName: 'Organisationsnummer',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '123456-7897',
  lengths: [10],
  display: (number) => `${number.slice(0, 6)}-${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const SE_FORMATS = [seVat, personnummer, orgnr];
