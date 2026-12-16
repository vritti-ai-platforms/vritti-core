import { isValidMod11_10 } from '../algorithms/iso7064.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Umsatzsteuer-Identifikationsnummer: 9 digits, not starting 0, ISO 7064 Mod 11, 10
export const deVat = defineFormat({
  code: 'VAT',
  country: 'DE',
  name: 'VAT number',
  localName: 'USt-IdNr.',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'DE136695976',
  prefix: 'DE',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    return isValidMod11_10(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Tells whether the first 10 digits of a tax ID use one digit two or three times and every other at most once
function hasIdnrDigitPattern(digits: string): boolean {
  const counts = new Map<string, number>();
  for (const digit of digits) counts.set(digit, (counts.get(digit) ?? 0) + 1);
  const repeated = [...counts.values()].filter((count) => count > 1);
  return repeated.length === 1 && repeated[0] <= 3;
}

// Steuerliche Identifikationsnummer (tax ID): 11 digits, not starting 0, one of the first ten used two or three times,
// and an ISO 7064 Mod 11, 10 check digit
export const idnr = defineFormat({
  code: 'IDNR',
  country: 'DE',
  name: 'Tax ID',
  localName: 'Steuerliche Identifikationsnummer',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '36 574 261 809',
  lengths: [11],
  display: (number) => `${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 8)} ${number.slice(8)}`,
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    if (!hasIdnrDigitPattern(number.slice(0, 10))) return fail(NumberErrorValues.COMPONENT);
    return isValidMod11_10(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const DE_FORMATS = [deVat, idnr];
