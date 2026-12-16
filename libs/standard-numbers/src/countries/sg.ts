import { defineFormat, fail, isDigits, mod, type NumberRefusal, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Entity type codes of UENs issued by other agencies
const ENTITY_TYPES = new Set([
  'CC',
  'CD',
  'CH',
  'CL',
  'CM',
  'CP',
  'CS',
  'CX',
  'DP',
  'FB',
  'FC',
  'FM',
  'FN',
  'GA',
  'GB',
  'GS',
  'HS',
  'LL',
  'LP',
  'MB',
  'MC',
  'MD',
  'MH',
  'MM',
  'MQ',
  'NB',
  'NR',
  'PA',
  'PB',
  'PF',
  'RF',
  'RP',
  'SM',
  'SS',
  'TC',
  'TU',
  'VH',
  'XL',
]);

const OTHER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWX0123456789';

// Sums each character's value times its weight
function sumOf(value: string, weights: readonly number[], characterValue: (character: string) => number): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += characterValue(value[i]) * weights[i];
  return sum;
}

// A business registered with ACRA: 8 digits and a check letter
function businessRefusal(number: string): NumberRefusal | null {
  if (!isDigits(number.slice(0, 8)) || !/[A-Z]/.test(number[8])) return fail(NumberErrorValues.FORMAT);
  const letter = 'XMKECAWLJDB'[sumOf(number, [10, 4, 9, 3, 8, 2, 7, 1], Number) % 11];
  return letter === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
}

// A local company: year of registration, 5 digits and a check letter
function localCompanyRefusal(number: string): NumberRefusal | null {
  if (!isDigits(number.slice(0, 9))) return fail(NumberErrorValues.FORMAT);
  if (Number(number.slice(0, 4)) > new Date().getFullYear()) return fail(NumberErrorValues.COMPONENT);
  const letter = 'ZKCMDNERGWH'[sumOf(number, [10, 8, 6, 4, 9, 7, 5, 3, 1], Number) % 11];
  return letter === number[9] ? null : fail(NumberErrorValues.CHECKSUM);
}

// Another entity: R, S or T for the century, the year, an entity type, 4 digits and a check character
function otherEntityRefusal(number: string): NumberRefusal | null {
  if (!'RST'.includes(number[0])) return fail(NumberErrorValues.COMPONENT);
  if (!isDigits(number.slice(1, 3)) || !isDigits(number.slice(5, 9))) return fail(NumberErrorValues.FORMAT);
  if (number[0] === 'T' && Number(number.slice(1, 3)) > new Date().getFullYear() % 100) {
    return fail(NumberErrorValues.COMPONENT);
  }
  if (!ENTITY_TYPES.has(number.slice(3, 5))) return fail(NumberErrorValues.COMPONENT);
  const sum = sumOf(number, [4, 3, 5, 3, 10, 2, 2, 5, 7], (character) => OTHER_ALPHABET.indexOf(character));
  return OTHER_ALPHABET[mod(sum - 5, 11)] === number[9] ? null : fail(NumberErrorValues.CHECKSUM);
}

// Unique Entity Number: 9 characters for businesses, 10 for local companies and other entities
export const uen = defineFormat({
  code: 'UEN',
  country: 'SG',
  name: 'UEN',
  localName: 'Unique Entity Number',
  kinds: [NumberKindValues.COMPANY_ID],
  example: '197401143C',
  lengths: [9, 10],
  check: (number) => {
    if (number.length === 9) return businessRefusal(number);
    return isDigits(number[0]) ? localCompanyRefusal(number) : otherEntityRefusal(number);
  },
});

// Check letters of an NRIC or FIN by the remainder, per first letter
const NRIC_CHECK_LETTERS: Record<string, string> = {
  S: 'JZIHGFEDCBA',
  T: 'JZIHGFEDCBA',
  F: 'XWUTRQPNMLK',
  G: 'XWUTRQPNMLK',
};

// NRIC or FIN (identity number): S or T for citizens and permanent residents (born before or since 2000), F or G for
// foreigners, M for foreigners since 2022, 7 digits and a check letter; an M number's check letter is not published,
// so only its shape is checked
export const nric = defineFormat({
  code: 'NRIC',
  country: 'SG',
  name: 'NRIC / FIN',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: 'S1234567D',
  lengths: [9],
  check: (number) => {
    if (!/^[STFGM]\d{7}[A-Z]$/.test(number)) return fail(NumberErrorValues.FORMAT);
    const letters = NRIC_CHECK_LETTERS[number[0]];
    if (!letters) return null;
    const offset = number[0] === 'T' || number[0] === 'G' ? 4 : 0;
    const sum = offset + weightedSum(number.slice(1, 8), [2, 7, 6, 5, 4, 3, 2]);
    return letters[sum % 11] === number[8] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const SG_FORMATS = [uen, nric];
