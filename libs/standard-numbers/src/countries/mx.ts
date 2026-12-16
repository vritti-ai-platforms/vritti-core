import { defineFormat, fail, isDigits, isValidDate, mod } from '../define.ts';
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

const CURP_ALPHABET = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

// State of birth codes of a CURP, NE for people born abroad
const CURP_STATES = new Set([
  'AS',
  'BC',
  'BS',
  'CC',
  'CL',
  'CM',
  'CS',
  'CH',
  'DF',
  'DG',
  'GT',
  'GR',
  'HG',
  'JC',
  'MC',
  'MN',
  'MS',
  'NT',
  'NL',
  'OC',
  'PL',
  'QT',
  'QR',
  'SP',
  'SL',
  'SR',
  'TC',
  'TS',
  'TL',
  'VZ',
  'YN',
  'ZS',
  'NE',
]);

// Clave Única de Registro de Población (population registry code): name initials, the birth date YYMMDD, sex (H, M
// or X), the state of birth, inner consonants, a character for the birth century (a digit for the 1900s) and a check
// digit
export const curp = defineFormat({
  code: 'CURP',
  country: 'MX',
  name: 'CURP',
  localName: 'Clave Única de Registro de Población',
  kinds: [NumberKindValues.PERSON_ID],
  example: 'HEGG560427MVZRRL04',
  lengths: [18],
  check: (number) => {
    if (!/^[A-ZÑ]{4}\d{6}[HMX][A-Z]{2}[A-ZÑ]{3}[0-9A-Z]\d$/.test(number)) return fail(NumberErrorValues.FORMAT);
    if (BLOCKED_INITIALS.has(number.slice(0, 4)) || !CURP_STATES.has(number.slice(11, 13))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    const year = (isDigits(number[16]) ? 1900 : 2000) + Number(number.slice(4, 6));
    if (!isValidDate(year, Number(number.slice(6, 8)), Number(number.slice(8, 10)))) {
      return fail(NumberErrorValues.COMPONENT);
    }
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += CURP_ALPHABET.indexOf(number[i]) * (18 - i);
    return String(mod(10 - sum, 10)) === number[17] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const MX_FORMATS = [rfc, curp];
