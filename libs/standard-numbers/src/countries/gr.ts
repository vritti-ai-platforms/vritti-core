import { defineFormat, fail, isDigits } from '../define.ts';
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

export const GR_FORMATS = [grVat];
