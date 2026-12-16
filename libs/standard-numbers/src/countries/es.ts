import { luhnModNCheckCharacter } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

// Check letter of a national ID (DNI) or foreigner's number (NIE) from its digits
function dniLetter(digits: string): string {
  return DNI_LETTERS[Number(digits) % 23];
}

// Tells whether a company tax number (CIF) ends in its check digit or the letter standing for it
function isValidCif(number: string): boolean {
  const digit = luhnModNCheckCharacter(number.slice(1, 8), '0123456789');
  return number[8] === digit || number[8] === 'JABCDEFGHI'[Number(digit)];
}

// Número de Identificación Fiscal: a DNI for residents, an NIE for foreigners (X, Y, Z), K/L/M numbers, or a CIF
// for legal entities; each ends in a check character
export const esVat = defineFormat({
  code: 'VAT',
  country: 'ES',
  name: 'VAT number',
  localName: 'NIF',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'ESB64717838',
  prefix: 'ES',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number.slice(1, 8))) return fail(NumberErrorValues.FORMAT);
    const first = number[0];
    let valid: boolean;
    if ('KLM'.includes(first)) {
      valid = number[8] === dniLetter(number.slice(1, 8));
    } else if (isDigits(first)) {
      valid = number[8] === dniLetter(number.slice(0, 8));
    } else if ('XYZ'.includes(first)) {
      valid = number[8] === dniLetter(String('XYZ'.indexOf(first)) + number.slice(1, 8));
    } else if ('ABCDEFGHJNPQRSUVW'.includes(first)) {
      valid = isValidCif(number);
    } else {
      return fail(NumberErrorValues.FORMAT);
    }
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const ES_FORMATS = [esVat];
