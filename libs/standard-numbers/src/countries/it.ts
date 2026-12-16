import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Partita IVA: 7-digit company number, 3-digit province office, Luhn check digit
export const itVat = defineFormat({
  code: 'VAT',
  country: 'IT',
  name: 'VAT number',
  localName: 'Partita IVA',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'IT00743110157',
  prefix: 'IT',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number) || Number(number.slice(0, 7)) === 0) return fail(NumberErrorValues.FORMAT);
    const office = number.slice(7, 10);
    if (!((office >= '001' && office <= '100') || ['120', '121', '888', '999'].includes(office))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Values of the characters in odd places (first, third, …) of a codice fiscale; digits count as A–J
const CF_ODD_VALUES = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23];

// Surname and name letters, the birth year, month letter, day (plus 40 for women) and place, and the check letter;
// digits taken by another person may be swapped for L–V (omocodia)
const CF_PATTERN = /^[A-Z]{6}[0-9L-NP-V]{2}[ABCDEHLMPRST][0-9L-NP-V]{2}[A-Z][0-9L-NP-V]{3}[A-Z]$/;

// Check letter of the first 15 characters of a codice fiscale
function cfCheckLetter(payload: string): string {
  let sum = 0;
  for (let i = 0; i < payload.length; i++) {
    const value = isDigits(payload[i]) ? Number(payload[i]) : payload.charCodeAt(i) - 65;
    sum += i % 2 === 0 ? CF_ODD_VALUES[value] : value;
  }
  return String.fromCharCode(65 + (sum % 26));
}

// Codice fiscale of a person: 16 letters and digits ending in a check letter; a company's is its VAT number
export const codiceFiscale = defineFormat({
  code: 'CF',
  country: 'IT',
  name: 'Codice fiscale',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: 'RCCMNL83S18D969H',
  lengths: [16],
  check: (number) => {
    if (!CF_PATTERN.test(number)) return fail(NumberErrorValues.FORMAT);
    return cfCheckLetter(number.slice(0, 15)) === number[15] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const IT_FORMATS = [itVat, codiceFiscale];
