import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits, isValidDate } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// VAT identification number (VATIN): OM and 10 characters, the last a digit or X; its check digit is not published,
// so only the shape is checked
export const omVat = defineFormat({
  code: 'VAT',
  country: 'OM',
  name: 'VAT number',
  localName: 'VATIN',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'OM1100006083',
  prefix: 'OM',
  lengths: [10],
  check: (number) => (/^\d{9}[\dX]$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Tax Registration Number: 15 digits, as the Federal Tax Authority documents it
export const aeTrn = defineFormat({
  code: 'TRN',
  country: 'AE',
  name: 'TRN',
  localName: 'Tax Registration Number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '100000000000003',
  lengths: [15],
  check: (number) => (isDigits(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// VAT registration number: 15 digits, the first and last 3 (ZATCA rule BR-KSA-40)
export const saVat = defineFormat({
  code: 'VAT',
  country: 'SA',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '300000000000003',
  droppedPrefixes: ['SA'],
  lengths: [15],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return number[0] === '3' && number[14] === '3'
      ? null
      : fail(NumberErrorValues.COMPONENT, 'A Saudi VAT number starts and ends with 3');
  },
});

// VAT account number: 15 digits, as the National Bureau for Revenue documents it
export const bhVat = defineFormat({
  code: 'VAT',
  country: 'BH',
  name: 'VAT number',
  localName: 'VAT account number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '200000000000002',
  droppedPrefixes: ['BH'],
  lengths: [15],
  check: (number) => (isDigits(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Emirates ID number: 784, the birth year, a 7-digit serial and a Luhn check digit
export const emiratesId = defineFormat({
  code: 'EMIRATES_ID',
  country: 'AE',
  name: 'Emirates ID',
  kinds: [NumberKindValues.PERSON_ID],
  example: '784-1968-6570305-0',
  lengths: [15],
  display: (number) => `${number.slice(0, 3)}-${number.slice(3, 7)}-${number.slice(7, 14)}-${number[14]}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (!number.startsWith('784')) return fail(NumberErrorValues.COMPONENT, 'An Emirates ID starts with 784');
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// National ID (citizens, starting 1) or Iqama number (residents, starting 2): 10 digits; the check digit is not
// published, so only the shape is checked
export const saNin = defineFormat({
  code: 'NIN',
  country: 'SA',
  name: 'National ID / Iqama number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '1012345678',
  lengths: [10],
  check: (number) => (/^[12]\d{9}$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Civil ID number: the birth century (2 for the 1900s, 3 for the 2000s), the birth date YYMMDD and 5 digits ending in
// a check digit; the check digit is not published, so only the shape and the date are checked
export const kwCivilId = defineFormat({
  code: 'CIVIL_ID',
  country: 'KW',
  name: 'Civil ID number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '285072312345',
  lengths: [12],
  check: (number) => {
    if (!/^[23]\d{11}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const year = (number[0] === '2' ? 1900 : 2000) + Number(number.slice(1, 3));
    return isValidDate(year, Number(number.slice(3, 5)), Number(number.slice(5, 7)))
      ? null
      : fail(NumberErrorValues.COMPONENT);
  },
});

// CPR number (personal number): the birth year and month YYMM, a 4-digit serial and a check digit; the check digit is
// not published, so only the shape and the month are checked
export const bhCpr = defineFormat({
  code: 'CPR',
  country: 'BH',
  name: 'CPR number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '850712345',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const month = Number(number.slice(2, 4));
    return month >= 1 && month <= 12 ? null : fail(NumberErrorValues.COMPONENT);
  },
});

// QID (Qatar ID number): the birth century (2 for the 1900s, 3 for the 2000s), the birth year, the 3-digit nationality
// code and a 5-digit serial; only the shape is checked
export const qaQid = defineFormat({
  code: 'QID',
  country: 'QA',
  name: 'QID',
  localName: 'Qatar ID number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '28563412345',
  lengths: [11],
  check: (number) => (/^[23]\d{10}$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Civil number of a citizen's ID card or a resident card: 8 digits, the lowest written with leading zeros (00000001);
// no check digit is published, so only the shape is checked
export const omCivilNumber = defineFormat({
  code: 'CIVIL_NUMBER',
  country: 'OM',
  name: 'Civil number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '12345678',
  lengths: [8],
  normalize: (number) => (/^\d{1,7}$/.test(number) ? number.padStart(8, '0') : number),
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return Number(number) > 0 ? null : fail(NumberErrorValues.COMPONENT);
  },
});

export const GCC_FORMATS = [omVat, aeTrn, saVat, bhVat, omCivilNumber, emiratesId, saNin, kwCivilId, bhCpr, qaQid];
