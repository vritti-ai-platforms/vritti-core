import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit: weights 1–9 repeating, and on a remainder of 10 again from 3
function checkDigit(payload: string): string {
  let sum = 0;
  for (let i = 0; i < payload.length; i++) sum += (1 + (i % 9)) * Number(payload[i]);
  let check = sum % 11;
  if (check === 10) {
    check = 0;
    for (let i = 0; i < payload.length; i++) check += (1 + ((i + 2) % 9)) * Number(payload[i]);
  }
  return String((check % 11) % 10);
}

// PVM mokėtojo kodas: 9 digits for legal entities (eighth digit 1) or 12 for temporary registrations (eleventh 1)
export const ltVat = defineFormat({
  code: 'VAT',
  country: 'LT',
  name: 'VAT number',
  localName: 'PVM mokėtojo kodas',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'LT119511515',
  prefix: 'LT',
  lengths: [9, 12],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (number[number.length - 2] !== '1') return fail(NumberErrorValues.COMPONENT);
    return checkDigit(number.slice(0, -1)) === number.at(-1) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const LT_FORMATS = [ltVat];
