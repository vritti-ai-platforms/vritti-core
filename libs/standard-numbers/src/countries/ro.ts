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

// County codes of a trade register number: the 40 counties (Bucharest 40), Călărași 51 and Giurgiu 52
const ONRC_COUNTIES = new Set([...Array.from({ length: 40 }, (_, i) => String(i + 1).padStart(2, '0')), '51', '52']);

// An old-style number as stored: kind, 2-digit county, order number and year
const ONRC_OLD = /^([JFC])(\d{2})\/(\d{1,6})\/(\d{4})$/;

// A number given since 26 July 2024: kind, year, 6-digit serial, county of the registered office and check digit
const ONRC_NEW = /^([JFC])(\d{4})(\d{6})(\d{2})(\d)$/;

// Rewrites a typed number into its stored form: a new-style number without separators, an old-style one as
// J05/2916/1993 read from its parts however they are separated (slashes, spaces, dashes; a registration date for the
// year); an old-style number typed with no separators cannot be split and is left as typed
function onrcStoredForm(typed: string): string {
  const groups = typed.split(/[\s/-]+/).filter(Boolean);
  const joined = groups.join('');
  if (groups.length === 1 || ONRC_NEW.test(joined)) return joined;
  if (/^[JFC]$/.test(groups[0]) && groups.length === 4) groups.splice(0, 2, groups[0] + groups[1]);
  const kind = /^([JFC])(\d{1,2})$/.exec(groups[0]);
  const year = /^(?:\d{2}\.\d{2}\.)?(\d{4})$/.exec(groups[2] ?? '');
  if (!kind || !year || groups.length !== 3 || !/^\d{1,6}$/.test(groups[1])) return joined;
  return `${kind[1]}${kind[2].padStart(2, '0')}/${groups[1]}/${year[1]}`;
}

// Tells whether a trade register year is one the register has given out numbers in
function isOnrcYear(year: string): boolean {
  return Number(year) >= 1990 && Number(year) <= new Date().getUTCFullYear();
}

// Check digit of a new-style number: the kind letter's character code plus every digit, modulo 10
function onrcCheckDigit(payload: string): string {
  const sum = [...payload.slice(1)].reduce((total, digit) => total + Number(digit), payload.charCodeAt(0));
  return String(sum % 10);
}

// Număr de ordine în registrul comerțului (trade register number): J for companies, F for sole traders, C for
// cooperatives; given since 26 July 2024 as the year, a 6-digit serial, the county and a check digit (J2018001312158),
// before that as county, order number and year with slashes (J40/2468/2010), which stay valid
export const onrc = defineFormat({
  code: 'ONRC',
  country: 'RO',
  name: 'Trade register number',
  localName: 'Număr de ordine în registrul comerțului',
  kinds: [NumberKindValues.COMPANY_ID],
  example: 'J2018001312158',
  lengths: [10, 11, 12, 13, 14, 15],
  separators: /^\s+|\s+$/g,
  normalize: onrcStoredForm,
  check: (number) => {
    const old = ONRC_OLD.exec(number);
    if (old) {
      return ONRC_COUNTIES.has(old[2]) && isOnrcYear(old[4]) ? null : fail(NumberErrorValues.COMPONENT);
    }
    const current = ONRC_NEW.exec(number);
    if (!current)
      return fail(NumberErrorValues.FORMAT, 'Enter a trade register number like J2018001312158 or J40/2468/2010');
    if (!isOnrcYear(current[2])) return fail(NumberErrorValues.COMPONENT);
    return onrcCheckDigit(number.slice(0, 13)) === current[5] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const RO_FORMATS = [roVat, cnp, onrc];
