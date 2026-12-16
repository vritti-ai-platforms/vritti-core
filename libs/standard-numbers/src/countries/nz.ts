import { defineFormat, fail, isDigits, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit over 8 digits: the primary weights, and the secondary ones when the first gives 10
function checkDigit(payload: string): string {
  const digits = payload.padStart(8, '0');
  const primary = mod(-weightedSum(digits, [3, 2, 7, 6, 5, 4, 3, 2]), 11);
  if (primary !== 10) return String(primary);
  return String(mod(-weightedSum(digits, [7, 4, 3, 2, 5, 2, 7, 6]), 11));
}

// IRD number, also the GST number: 8 or 9 digits between 10,000,000 and 150,000,000 with a mod 11 check digit
export const nzIrd = defineFormat({
  code: 'IRD',
  country: 'NZ',
  name: 'IRD number',
  kinds: [NumberKindValues.TAX_REGISTRATION, NumberKindValues.TAX_ID],
  example: '49-098-576',
  droppedPrefixes: ['NZ'],
  lengths: [8, 9],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const value = Number(number);
    if (value <= 10_000_000 || value >= 150_000_000) return fail(NumberErrorValues.COMPONENT);
    return checkDigit(number.slice(0, -1)) === number.at(-1) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const NZ_FORMATS = [nzIrd];
