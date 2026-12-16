import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Enterprise number, the VAT number: 10 digits starting 0 or 1, the last two making the rest divisible by 97
export const beVat = defineFormat({
  code: 'VAT',
  country: 'BE',
  name: 'VAT number',
  localName: 'Ondernemingsnummer / Numéro d’entreprise',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.COMPANY_ID],
  example: 'BE0428759497',
  prefix: 'BE',
  lengths: [10],
  normalize: (number) => {
    const opened = number.startsWith('(0)') ? `0${number.slice(3)}` : number;
    return opened.length === 9 ? `0${opened}` : opened;
  },
  check: (number) => {
    if (!isDigits(number) || Number(number) === 0) return fail(NumberErrorValues.FORMAT);
    if (number[0] !== '0' && number[0] !== '1') return fail(NumberErrorValues.COMPONENT);
    const valid = (Number(number.slice(0, 8)) + Number(number.slice(8))) % 97 === 0;
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const BE_FORMATS = [beVat];
