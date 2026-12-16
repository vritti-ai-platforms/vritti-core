import { DIGITS_AND_LETTERS, isValidLuhn, isValidLuhnModN } from '../algorithms/luhn-mod-n.ts';
import { isValidVerhoeff } from '../algorithms/verhoeff.ts';
import { defineFormat, fail } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

const PAN_PATTERN = /^[A-Z]{5}\d{4}[A-Z]$/;

// State code, the holder's PAN (or another ID for special registrations), entity number, a default letter and the
// check character
const GSTIN_PATTERN = /^\d{2}[0-9A-Z]{10}[1-9A-Z][0-9A-Z]{2}$/;

// GST state codes: 01–38 for the states and union territories, 97 Other Territory, 99 Centre Jurisdiction
const GST_STATE_CODES = new Set([...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, '0')), '97', '99']);

// Permanent Account Number: 5 letters, 4 digits and a letter, issued to persons and organizations
export const pan = defineFormat({
  code: 'PAN',
  country: 'IN',
  name: 'PAN',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID, NumberKindValues.COMPANY_ID],
  example: 'AAZFP5239K',
  lengths: [10],
  check: (number) => (PAN_PATTERN.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Returns the GST state code a valid GSTIN is registered in, matching a jurisdiction's region code
function gstinRegion(value: string): string | null {
  const check = gstin.validate(value);
  return check.valid ? check.value.slice(0, 2) : null;
}

// GST identification number, issued per state and naming it
export const gstin = defineFormat(
  {
    code: 'GSTIN',
    country: 'IN',
    name: 'GSTIN',
    kinds: [NumberKindValues.TAX_REGISTRATION],
    example: '36AAZFP5239K1ZD',
    lengths: [15],
    check: (number) => {
      if (!GSTIN_PATTERN.test(number)) return fail(NumberErrorValues.FORMAT);
      if (!GST_STATE_CODES.has(number.slice(0, 2))) {
        return fail(NumberErrorValues.COMPONENT, `${number.slice(0, 2)} is not a GST state code`);
      }
      return isValidLuhnModN(number, DIGITS_AND_LETTERS) ? null : fail(NumberErrorValues.CHECKSUM);
    },
  },
  { regionOf: gstinRegion },
);

// Returns the PAN inside a valid GSTIN, or null for registrations built on another ID (tax deductors, non-residents)
export function panOfGstin(value: string): string | null {
  const check = gstin.validate(value);
  if (!check.valid) return null;
  const inner = pan.validate(check.value.slice(2, 12));
  return inner.valid ? inner.value : null;
}

// Aadhaar number: 12 digits, never starting with 0 or 1, ending in a Verhoeff check digit
export const aadhaar = defineFormat({
  code: 'AADHAAR',
  country: 'IN',
  name: 'Aadhaar number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '2341 2341 2346',
  lengths: [12],
  check: (number) => {
    if (!/^[2-9]\d{11}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    return isValidVerhoeff(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
  display: (number) => number.replace(/(\d{4})(?=\d)/g, '$1 '),
});

// Voter ID (Electoral Photo Identity Card number): the constituency's 3 letters, a 6-digit serial and its Luhn check
// digit
export const epic = defineFormat({
  code: 'EPIC',
  country: 'IN',
  name: 'Voter ID',
  localName: 'EPIC number',
  kinds: [NumberKindValues.PERSON_ID],
  example: 'WKH1186253',
  lengths: [10],
  check: (number) => {
    if (!/^[A-Z]{3}\d{7}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    return isValidLuhn(number.slice(3)) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Corporate Identity Number: listed (L) or unlisted (U), the 5-digit industry code, the state, the year of
// incorporation, the kind of company and a 6-digit registration number
export const cin = defineFormat({
  code: 'CIN',
  country: 'IN',
  name: 'CIN',
  localName: 'Corporate Identity Number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: 'L85110KA1981PLC013115',
  lengths: [21],
  check: (number) => (/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Udyam Registration Number of a micro, small or medium enterprise: UDYAM, the state, the district and a 7-digit
// serial
export const udyam = defineFormat({
  code: 'UDYAM',
  country: 'IN',
  name: 'Udyam Registration Number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: 'UDYAM-MH-18-0012345',
  lengths: [16],
  check: (number) => (/^UDYAM[A-Z]{2}\d{9}$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
  display: (number) => `${number.slice(0, 5)}-${number.slice(5, 7)}-${number.slice(7, 9)}-${number.slice(9)}`,
});

// LLP Identification Number of a limited liability partnership: 3 letters and 4 digits, given out in sequence
// (AAA-0001, AAA-0002, …, then AAB)
export const llpin = defineFormat({
  code: 'LLPIN',
  country: 'IN',
  name: 'LLPIN',
  localName: 'LLP Identification Number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: 'AAB-1234',
  lengths: [7],
  display: (number) => `${number.slice(0, 3)}-${number.slice(3)}`,
  check: (number) => (/^[A-Z]{3}\d{4}$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

export const IN_FORMATS = [gstin, pan, aadhaar, epic, cin, llpin, udyam];
