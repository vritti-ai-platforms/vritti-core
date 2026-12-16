import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Program identifiers of a program account: RC corporate income tax, RM import/export, RP payroll, RT GST/HST
const PROGRAMS = ['RC', 'RM', 'RP', 'RT'];

// Business Number: 9 digits (Luhn), or a program account adding a program and a 4-digit reference — a GST/HST
// registration is the RT account, e.g. 123026635 RT 0001
export const caBn = defineFormat({
  code: 'BN',
  country: 'CA',
  name: 'Business Number',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID, NumberKindValues.COMPANY_ID],
  example: '123026635 RT 0001',
  lengths: [9, 15],
  display: (number) =>
    number.length === 15 ? `${number.slice(0, 9)} ${number.slice(9, 11)} ${number.slice(11)}` : number,
  check: (number) => {
    if (!isDigits(number.slice(0, 9))) return fail(NumberErrorValues.FORMAT);
    if (!isValidLuhn(number.slice(0, 9))) return fail(NumberErrorValues.CHECKSUM);
    if (number.length === 15) {
      if (!PROGRAMS.includes(number.slice(9, 11))) return fail(NumberErrorValues.COMPONENT);
      if (!isDigits(number.slice(11))) return fail(NumberErrorValues.FORMAT);
    }
    return null;
  },
});

// Social Insurance Number: 9 digits with a Luhn check digit, never starting 0 or 8
export const sin = defineFormat({
  code: 'SIN',
  country: 'CA',
  name: 'SIN',
  localName: 'Social Insurance Number',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '123 456 782',
  lengths: [9],
  display: (number) => `${number.slice(0, 3)} ${number.slice(3, 6)} ${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (number[0] === '0' || number[0] === '8') return fail(NumberErrorValues.COMPONENT);
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const CA_FORMATS = [caBn, sin];
