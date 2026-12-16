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

// SIREN: a company's 9 digits with a Luhn check digit
export const siren = defineFormat({
  code: 'SIREN',
  country: 'FR',
  name: 'SIREN',
  localName: 'Numéro SIREN',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '732 829 320',
  lengths: [9],
  display: (number) => `${number.slice(0, 3)} ${number.slice(3, 6)} ${number.slice(6)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// SIREN of La Poste, whose establishments are numbered with a digit sum check instead of Luhn
const LA_POSTE_SIREN = '356000000';

// SIRET: the SIREN and a 5-digit establishment number, Luhn checked (La Poste's may instead have a digit sum that is
// a multiple of 5)
export const siret = defineFormat({
  code: 'SIRET',
  country: 'FR',
  name: 'SIRET',
  localName: 'Numéro SIRET',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '732 829 320 00074',
  lengths: [14],
  display: (number) => `${number.slice(0, 3)} ${number.slice(3, 6)} ${number.slice(6, 9)} ${number.slice(9)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (!isValidLuhn(number.slice(0, 9))) return fail(NumberErrorValues.CHECKSUM);
    const laPoste =
      number.startsWith(LA_POSTE_SIREN) && [...number].reduce((total, digit) => total + Number(digit), 0) % 5 === 0;
    return isValidLuhn(number) || laPoste ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// NIR (social security number): sex, the birth year and month, the birth department (2A and 2B for Corsica, read as
// 19 and 18) and commune, an order number and a 2-digit key, 97 minus the rest modulo 97
export const nir = defineFormat({
  code: 'NIR',
  country: 'FR',
  name: 'Social security number',
  localName: 'NIR',
  kinds: [NumberKindValues.PERSON_ID],
  example: '2 95 10 99 126 111 93',
  lengths: [15],
  display: (number) =>
    [
      number[0],
      number.slice(1, 3),
      number.slice(3, 5),
      number.slice(5, 7),
      number.slice(7, 10),
      number.slice(10, 13),
      number.slice(13),
    ].join(' '),
  check: (number) => {
    if (!/^[1-478]\d{4}(\d{2}|2A|2B)\d{8}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const department = { '2A': '19', '2B': '18' }[number.slice(5, 7)] ?? number.slice(5, 7);
    const value = Number(number.slice(0, 5) + department + number.slice(7, 13));
    return String(97 - (value % 97)).padStart(2, '0') === number.slice(13) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Numéro fiscal (tax number of a person): 13 digits starting 0–3, the last three the first ten modulo 511
export const frNif = defineFormat({
  code: 'NIF',
  country: 'FR',
  name: 'Tax number',
  localName: 'Numéro fiscal',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '30 23 217 600 053',
  lengths: [13],
  display: (number) =>
    [number.slice(0, 2), number.slice(2, 4), number.slice(4, 7), number.slice(7, 10), number.slice(10)].join(' '),
  check: (number) => {
    if (!/^[0-3]\d{12}$/.test(number)) return fail(NumberErrorValues.FORMAT);
    return Number(number.slice(0, 10)) % 511 === Number(number.slice(10)) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const FR_FORMATS = [frVat, siren, siret, nir, frNif];
