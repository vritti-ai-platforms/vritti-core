import { defineFormat, fail, isDigits, isValidDate, type NumberRefusal, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// County codes of a personal numerical code (CNP)
const CNP_COUNTIES = new Set([
  ...Array.from({ length: 48 }, (_, i) => String(i + 1).padStart(2, '0')),
  '51',
  '52',
  '70',
  '80',
  '81',
  '82',
  '83',
]);

// Birth century by a CNP's first digit
const CNP_CENTURIES: Record<string, number> = { 1: 1900, 2: 1900, 3: 1800, 4: 1800, 5: 2000, 6: 2000 };

// Checks a personal numerical code (CNP): sex and century, birth date, county, check digit
export function cnpRefusal(number: string): NumberRefusal | null {
  if (number[0] === '0') return fail(NumberErrorValues.COMPONENT);
  const year = Number(number.slice(1, 3)) + (CNP_CENTURIES[number[0]] ?? 1900);
  if (!isValidDate(year, Number(number.slice(3, 5)), Number(number.slice(5, 7)))) {
    return fail(NumberErrorValues.COMPONENT);
  }
  if (!CNP_COUNTIES.has(number.slice(7, 9))) return fail(NumberErrorValues.COMPONENT);
  const check = weightedSum(number, [2, 7, 9, 1, 4, 6, 3, 5, 8, 2, 7, 9]) % 11;
  return String(check === 10 ? 1 : check) === number[12] ? null : fail(NumberErrorValues.CHECKSUM);
}

// Checks a company identifier (CUI / CIF): 2–10 digits, not starting 0, a weighted check digit
function cuiRefusal(number: string): NumberRefusal | null {
  if (number[0] === '0') return fail(NumberErrorValues.FORMAT);
  const payload = number.slice(0, -1).padStart(9, '0');
  const check = ((10 * weightedSum(payload, [7, 5, 3, 2, 1, 7, 5, 3, 2])) % 11) % 10;
  return String(check) === number.at(-1) ? null : fail(NumberErrorValues.CHECKSUM);
}

// Cod de înregistrare în scopuri de TVA: RO and a company identifier (CUI), or a person's CNP
export const roVat = defineFormat({
  code: 'VAT',
  country: 'RO',
  name: 'VAT number',
  localName: 'Cod de înregistrare în scopuri de TVA',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'RO18547290',
  prefix: 'RO',
  lengths: [2, 3, 4, 5, 6, 7, 8, 9, 10, 13],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return number.length === 13 ? cnpRefusal(number) : cuiRefusal(number);
  },
});

// Cod numeric personal (personal numerical code): sex and century, the birth date YYMMDD, the county, a serial and a
// check digit
export const cnp = defineFormat({
  code: 'CNP',
  country: 'RO',
  name: 'Personal numerical code',
  localName: 'Cod numeric personal',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '1630615123457',
  lengths: [13],
  check: (number) => (isDigits(number) ? cnpRefusal(number) : fail(NumberErrorValues.FORMAT)),
});

export const RO_FORMATS = [roVat, cnp];
