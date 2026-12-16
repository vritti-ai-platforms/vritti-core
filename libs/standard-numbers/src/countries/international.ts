import { isValidMod97_10 } from '../algorithms/iso7064.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Legal Entity Identifier (ISO 17442): 18 letters or digits and 2 check digits, ISO 7064 Mod 97, 10
export const lei = defineFormat({
  code: 'LEI',
  country: null,
  name: 'LEI',
  localName: 'Legal Entity Identifier',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '213800KUD8LAJWSQ9D15',
  lengths: [20],
  check: (number) => {
    if (!/^[0-9A-Z]{18}\d{2}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    return isValidMod97_10(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// D-U-N-S number: 9 digits issued by Dun & Bradstreet, with no published check digit
export const duns = defineFormat({
  code: 'DUNS',
  country: null,
  name: 'D-U-N-S number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '123456789',
  lengths: [9],
  check: (number) => (isDigits(number) ? null : fail(NumberErrorValues.FORMAT)),
});

export const INTERNATIONAL_FORMATS = [lei, duns];
