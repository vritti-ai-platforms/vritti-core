import { defineFormat, fail } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Value each digit in an even position adds to the check letter
const EVEN_POSITION_VALUES = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21];

// VAT number: 8 digits and a check letter; numbers never start with 12
export const cyVat = defineFormat({
  code: 'VAT',
  country: 'CY',
  name: 'VAT number',
  localName: 'Αριθμός Εγγραφής Φ.Π.Α.',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'CY10259033P',
  prefix: 'CY',
  lengths: [9],
  check: (number) => {
    if (!/^\d{8}[A-Z]$/.test(number)) return fail(NumberErrorValues.FORMAT);
    if (number.startsWith('12')) return fail(NumberErrorValues.COMPONENT);
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += i % 2 === 0 ? EVEN_POSITION_VALUES[Number(number[i])] : Number(number[i]);
    return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[sum % 26] === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const CY_FORMATS = [cyVat];
