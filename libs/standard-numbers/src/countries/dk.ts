import { defineFormat, fail, isDigits, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// CVR number, the VAT number: 8 digits, not starting 0, weighted sum divisible by 11
export const dkVat = defineFormat({
  code: 'VAT',
  country: 'DK',
  name: 'VAT number',
  localName: 'CVR-nummer',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.COMPANY_ID],
  example: 'DK13585628',
  prefix: 'DK',
  lengths: [8],
  check: (number) => {
    if (!isDigits(number) || number[0] === '0') return fail(NumberErrorValues.FORMAT);
    return weightedSum(number, [2, 7, 6, 5, 4, 3, 2, 1]) % 11 === 0 ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const DK_FORMATS = [dkVat];
