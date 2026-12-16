import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';
import { birthNumberRefusal } from './cz.ts';

// IČ DPH: 10 digits divisible by 11 with the third digit 2, 3, 4, 7, 8 or 9, or a person's birth number
export const skVat = defineFormat({
  code: 'VAT',
  country: 'SK',
  name: 'VAT number',
  localName: 'IČ DPH',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'SK2022749619',
  prefix: 'SK',
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    if (birthNumberRefusal(number) === null) return null;
    if (number[0] === '0' || !'234789'.includes(number[2])) return fail(NumberErrorValues.FORMAT);
    return Number(number) % 11 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Rodné číslo (birth number): the birth date YYMMDD, women's month plus 50, a serial and since 1954 a check digit
export const skRc = defineFormat({
  code: 'RC',
  country: 'SK',
  name: 'Birth number',
  localName: 'Rodné číslo',
  kinds: [NumberKindValues.PERSON_ID],
  example: '710319/2745',
  lengths: [9, 10],
  display: (number) => `${number.slice(0, 6)}/${number.slice(6)}`,
  check: (number) => (isDigits(number) ? birthNumberRefusal(number) : fail(NumberErrorValues.FORMAT)),
});

export const SK_FORMATS = [skVat, skRc];
