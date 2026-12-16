import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Número de Identificação Fiscal: 9 digits, not starting 0, a mod 11 check digit
export const ptVat = defineFormat({
  code: 'VAT',
  country: 'PT',
  name: 'VAT number',
  localName: 'NIF',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'PT501964843',
  prefix: 'PT',
  lengths: [9],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    const check = mod(11 - weightedSum(number, [9, 8, 7, 6, 5, 4, 3, 2]), 11) % 10;
    return String(check) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Tells whether a citizen card number checks out: its characters (digits, letters A = 10 …) from the right, every
// second doubled (less 9 above 9), summing to a multiple of 10
function isValidCitizenCard(number: string): boolean {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let value = Number.parseInt(number[number.length - 1 - i], 36);
    if (i % 2 === 1) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
  }
  return sum % 10 === 0;
}

// Número do Cartão de Cidadão (citizen card number): the 8-digit civil ID number and its check digit, a 2-character
// version and a final check digit
export const citizenCard = defineFormat({
  code: 'CC',
  country: 'PT',
  name: 'Citizen card number',
  localName: 'Número do Cartão de Cidadão',
  kinds: [NumberKindValues.PERSON_ID],
  example: '05454679 6 ZY7',
  lengths: [12],
  display: (number) => `${number.slice(0, 8)} ${number[8]} ${number.slice(9)}`,
  check: (number) => {
    if (!/^\d{9}[0-9A-Z]{2}\d$/.test(number)) return fail(NumberErrorValues.FORMAT);
    return isValidCitizenCard(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const PT_FORMATS = [ptVat, citizenCard];
