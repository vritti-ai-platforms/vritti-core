import { luhnModNChecksum } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, mod } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Umsatzsteuer-Identifikationsnummer: U, 7 digits and a Luhn-based check digit
export const atVat = defineFormat({
  code: 'VAT',
  country: 'AT',
  name: 'VAT number',
  localName: 'UID-Nummer',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'ATU13585627',
  prefix: 'AT',
  lengths: [9],
  check: (number) => {
    if (!/^U\d{8}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const check = mod(6 - luhnModNChecksum(number.slice(1, 8), '0123456789'), 10);
    return String(check) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const AT_FORMATS = [atVat];
