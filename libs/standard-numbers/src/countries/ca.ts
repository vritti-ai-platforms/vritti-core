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

export const CA_FORMATS = [caBn];
