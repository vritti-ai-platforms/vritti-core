import { isValidLuhn } from '../algorithms/luhn-mod-n.ts';
import { defineFormat, fail, isDigits, isValidDate } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// VAT number: 10 digits starting with 4, as SARS documents it; some of SARS's own examples fail the check digit, so
// only the shape is checked
export const zaVat = defineFormat({
  code: 'VAT',
  country: 'ZA',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '4000000000',
  droppedPrefixes: ['ZA'],
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return number[0] === '4' ? null : fail(NumberErrorValues.COMPONENT, 'A South African VAT number starts with 4');
  },
});

// Income tax reference number: 10 digits starting 0, 1, 2, 3 or 9, with a Luhn check digit
export const zaTin = defineFormat({
  code: 'TIN',
  country: 'ZA',
  name: 'Tax reference number',
  kinds: [NumberKindValues.TAX_ID],
  example: '0001339050',
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (!'01239'.includes(number[0])) return fail(NumberErrorValues.COMPONENT);
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Identity number: the birth date YYMMDD, a 4-digit sequence (5000 up for men), citizenship (0 citizens, 1 permanent
// residents, 2 refugees), a digit and a Luhn check digit
export const zaId = defineFormat({
  code: 'ID',
  country: 'ZA',
  name: 'Identity number',
  kinds: [NumberKindValues.PERSON_ID],
  example: '8001015009087',
  lengths: [13],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const year = Number(number.slice(0, 2));
    const month = Number(number.slice(2, 4));
    const day = Number(number.slice(4, 6));
    if (!isValidDate(1900 + year, month, day) && !isValidDate(2000 + year, month, day)) {
      return fail(NumberErrorValues.COMPONENT);
    }
    if (!'012'.includes(number[10])) return fail(NumberErrorValues.COMPONENT);
    return isValidLuhn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const ZA_FORMATS = [zaVat, zaTin, zaId];
