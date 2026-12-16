import { defineFormat, fail, isValidDate } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Name initials the tax authority never issues for persons, as they spell rude words
const BLOCKED_INITIALS = new Set([
  'BUEI',
  'BUEY',
  'CACA',
  'CACO',
  'CAGA',
  'CAGO',
  'CAKA',
  'CAKO',
  'COGE',
  'COJA',
  'COJE',
  'COJI',
  'COJO',
  'CULO',
  'FETO',
  'GUEY',
  'JOTO',
  'KACA',
  'KACO',
  'KAGA',
  'KAGO',
  'KAKA',
  'KOGE',
  'KOJO',
  'KULO',
  'MAME',
  'MAMO',
  'MEAR',
  'MEAS',
  'MEON',
  'MION',
  'MOCO',
  'MULA',
  'PEDA',
  'PEDO',
  'PENE',
  'PUTA',
  'PUTO',
  'QULO',
  'RATA',
  'RUIN',
]);

const PERSON = /^[A-Z&Ñ]{4}\d{6}[0-9A-Z]{0,3}$/;
const COMPANY = /^[A-Z&Ñ]{3}\d{6}[0-9A-Z]{3}$/;

// Tells whether 6 digits are a real YYMMDD date
function isValidYymmdd(digits: string): boolean {
  return isValidDate(2000 + Number(digits.slice(0, 2)), Number(digits.slice(2, 4)), Number(digits.slice(4, 6)));
}

// Registro Federal de Contribuyentes: name initials (4 for persons, 3 for companies), a YYMMDD date and a 3-character
// serial; many issued numbers fail the published check digit, so it is not enforced
export const rfc = defineFormat({
  code: 'RFC',
  country: 'MX',
  name: 'RFC',
  localName: 'Registro Federal de Contribuyentes',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'MAB9307148T4',
  lengths: [10, 12, 13],
  check: (number) => {
    if (number.length === 12) {
      if (!COMPANY.test(number)) return fail(NumberErrorValues.FORMAT);
      return isValidYymmdd(number.slice(3, 9)) ? null : fail(NumberErrorValues.COMPONENT);
    }
    if (!PERSON.test(number)) return fail(NumberErrorValues.FORMAT);
    if (BLOCKED_INITIALS.has(number.slice(0, 4))) return fail(NumberErrorValues.COMPONENT);
    return isValidYymmdd(number.slice(4, 10)) ? null : fail(NumberErrorValues.COMPONENT);
  },
});

export const MX_FORMATS = [rfc];
