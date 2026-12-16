import { defineFormat, fail, isDigits, isValidDate } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit of Lithuanian and Estonian numbers: weights 1–9 repeating, and on a remainder of 10 again from 3
export function balticCheckDigit(payload: string): string {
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
    return balticCheckDigit(number.slice(0, -1)) === number.at(-1) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Birth century by a personal code's first digit (sex and century)
const ASMENS_CENTURIES: Record<string, number> = { 1: 1800, 2: 1800, 3: 1900, 4: 1900, 5: 2000, 6: 2000 };

// Asmens kodas (personal code): sex and century, the birth date YYMMDD, a 3-digit serial and a check digit; codes
// starting 9 are given without a birth date
export const asmensKodas = defineFormat({
  code: 'ASMENS_KODAS',
  country: 'LT',
  name: 'Personal code',
  localName: 'Asmens kodas',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '33309240064',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (number[0] !== '9') {
      const century = ASMENS_CENTURIES[number[0]];
      const year = century + Number(number.slice(1, 3));
      if (!century || !isValidDate(year, Number(number.slice(3, 5)), Number(number.slice(5, 7)))) {
        return fail(NumberErrorValues.COMPONENT);
      }
    }
    return balticCheckDigit(number.slice(0, 10)) === number[10] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const LT_FORMATS = [ltVat, asmensKodas];
