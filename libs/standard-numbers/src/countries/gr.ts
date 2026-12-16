import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits, isValidDate } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit of the first 8 digits: read as binary-weighted, doubled, modulo 11 and 10
function checkDigit(payload: string): string {
  let sum = 0;
  for (const digit of payload) sum = sum * 2 + Number(digit);
  return String(((sum * 2) % 11) % 10);
}

// Αριθμός Φορολογικού Μητρώου, the VAT number: 9 digits; Greece's VAT prefix is EL
export const grVat = defineFormat({
  code: 'VAT',
  country: 'GR',
  name: 'VAT number',
  localName: 'ΑΦΜ',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: 'EL094259216',
  prefix: 'EL',
  droppedPrefixes: ['GR'],
  lengths: [9],
  normalize: (number) => (number.length === 8 ? `0${number}` : number),
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return checkDigit(number.slice(0, 8)) === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// AMKA (social security number): the birth date DDMMYY, a serial and a Luhn check digit
export const amka = defineFormat({
  code: 'AMKA',
  country: 'GR',
  name: 'AMKA',
  localName: 'Αριθμός Μητρώου Κοινωνικής Ασφάλισης',
  kinds: [NumberKindValues.PERSON_ID],
  example: '01015734500',
  lengths: [11],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const day = Number(number.slice(0, 2));
    const month = Number(number.slice(2, 4));
    const year = Number(number.slice(4, 6));
    if (!isValidDate(1900 + year, month, day) && !isValidDate(2000 + year, month, day)) {
      return fail(NumberErrorValues.COMPONENT);
    }
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const GR_FORMATS = [grVat, amka];
