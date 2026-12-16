import { DIGITS_AND_LETTERS, isValidLuhnModN } from '../algorithms/luhn-mod-n.ts';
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

export const IN_FORMATS = [gstin, pan, aadhaar];
