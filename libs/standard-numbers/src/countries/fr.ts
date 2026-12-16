import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// The key characters of new-style numbers: digits and letters without I and O
const KEY_ALPHABET = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';

// Tells whether a number's two-character key matches its SIREN, old style (two digits) or new style (a letter)
function hasValidKey(number: string): boolean {
  const siren = Number(number.slice(2));
  if (isDigits(number)) return Number(number.slice(0, 2)) === Number(`${number.slice(2)}12`) % 97;
  const first = KEY_ALPHABET.indexOf(number[0]);
  const second = KEY_ALPHABET.indexOf(number[1]);
  const check = isDigits(number[0]) ? first * 24 + second - 10 : first * 34 + second - 100;
  return (siren + 1 + Math.floor(check / 11)) % 11 === check % 11;
}

// Numéro de TVA intracommunautaire: a two-character key and the 9-digit SIREN (Luhn), or 000 and a number for
// businesses without one
export const frVat = defineFormat({
  code: 'VAT',
  country: 'FR',
  name: 'VAT number',
  localName: 'Numéro de TVA',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'FR23334175221',
  prefix: 'FR',
  lengths: [11],
  check: (number) => {
    if (!KEY_ALPHABET.includes(number[0]) || !KEY_ALPHABET.includes(number[1]) || !isDigits(number.slice(2))) {
      return fail(NumberErrorValues.FORMAT);
    }
    if (number.slice(2, 5) !== '000' && !isValidLuhn(number.slice(2))) return fail(NumberErrorValues.CHECKSUM);
    return hasValidKey(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const FR_FORMATS = [frVat];
