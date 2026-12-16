import { defineFormat, fail, isDigits, mod } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// One check digit over values read as character code minus 48 (letters count from A = 17)
function checkDigit(values: readonly number[], weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += weights[i] * values[i];
  return mod(11 - sum, 11) % 10;
}

// Cadastro Nacional da Pessoa Jurídica: 12 letters or digits (company and branch) and two mod 11 check digits;
// letters allowed since July 2026
export const cnpj = defineFormat({
  code: 'CNPJ',
  country: 'BR',
  name: 'CNPJ',
  localName: 'Cadastro Nacional da Pessoa Jurídica',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.COMPANY_ID],
  example: '16.727.230/0001-97',
  lengths: [14],
  display: (number) =>
    `${number.slice(0, 2)}.${number.slice(2, 5)}.${number.slice(5, 8)}/${number.slice(8, 12)}-${number.slice(12)}`,
  check: (number) => {
    if (!/^[0-9A-Z]{12}\d{2}$/.test(number) || number.startsWith('000000000000')) {
      return fail(NumberErrorValues.FORMAT);
    }
    const values = [...number.slice(0, 12)].map((character) => character.charCodeAt(0) - 48);
    const first = checkDigit(values, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    const second = checkDigit([...values, first], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    return `${first}${second}` === number.slice(12) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Cadastro de Pessoas Físicas (individual taxpayer number): 9 digits and two mod 11 check digits, never one digit
// repeated
export const cpf = defineFormat({
  code: 'CPF',
  country: 'BR',
  name: 'CPF',
  localName: 'Cadastro de Pessoas Físicas',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '390.533.447-05',
  lengths: [11],
  display: (number) => `${number.slice(0, 3)}.${number.slice(3, 6)}.${number.slice(6, 9)}-${number.slice(9)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (/^(\d)\1{10}$/.test(number)) return fail(NumberErrorValues.COMPONENT);
    const values = [...number].map(Number);
    const first = checkDigit(values, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
    const second = checkDigit(values, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    return `${first}${second}` === number.slice(9) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const BR_FORMATS = [cnpj, cpf];
