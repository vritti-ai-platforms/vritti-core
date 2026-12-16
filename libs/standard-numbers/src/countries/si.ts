import { defineFormat, fail, isDigits, isValidDate, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Identifikacijska številka za DDV: 8 digits, not starting 0, a mod 11 check digit
export const siVat = defineFormat({
  code: 'VAT',
  country: 'SI',
  name: 'VAT number',
  localName: 'ID za DDV',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'SI50223054',
  prefix: 'SI',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    const check = 11 - (weightedSum(number, [8, 7, 6, 5, 4, 3, 2]) % 11);
    return String(check === 10 ? 0 : check) === number[7] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// EMŠO (unique master citizen number): the birth date DDMMYYY (year less 1000, or less 2000 below 800), the
// register, a 3-digit serial and a check digit
export const emso = defineFormat({
  code: 'EMSO',
  country: 'SI',
  name: 'EMŠO',
  localName: 'Enotna matična številka občana',
  kinds: [NumberKindValues.PERSON_ID],
  example: '0101006500006',
  lengths: [13],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const shortYear = Number(number.slice(4, 7));
    const year = shortYear >= 800 ? 1000 + shortYear : 2000 + shortYear;
    if (!isValidDate(year, Number(number.slice(2, 4)), Number(number.slice(0, 2)))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    const remainder = weightedSum(number, [7, 6, 5, 4, 3, 2, 7, 6, 5, 4, 3, 2]) % 11;
    const check = remainder === 0 ? 0 : 11 - remainder;
    return String(check) === number[12] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Matična številka (registration number): a unit's 6 digits and a check digit, and 3 characters for a business unit
// (000 the main address)
export const maticna = defineFormat({
  code: 'MATICNA',
  country: 'SI',
  name: 'Registration number',
  localName: 'Matična številka',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '5147174000',
  lengths: [7, 10],
  check: (number) => {
    if (!/^\d{7}([0-9A-Z]\d{2})?$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const check = (11 - (weightedSum(number, [7, 6, 5, 4, 3, 2]) % 11)) % 10;
    return String(check) === number[6] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const SI_FORMATS = [siVat, emso, maticna];
