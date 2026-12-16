import { defineFormat, fail, isDigits, isValidDate, mod, weightedSum } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit of a legal entity's 9-digit number
function legalCheckDigit(payload: string): string {
  let check = weightedSum(payload, [1, 2, 3, 4, 5, 6, 7, 8]) % 11;
  if (check === 10) check = weightedSum(payload, [3, 4, 5, 6, 7, 8, 9, 10]) % 11;
  return String(check % 10);
}

// Tells whether a 10-digit number is a valid personal identity code (EGN), which starts with the birth date
function isValidEgn(number: string): boolean {
  let year = Number(number.slice(0, 2)) + 1900;
  let month = Number(number.slice(2, 4));
  const day = Number(number.slice(4, 6));
  if (month > 40) {
    year += 100;
    month -= 40;
  } else if (month > 20) {
    year -= 100;
    month -= 20;
  }
  if (!isValidDate(year, month, day)) return false;
  return String((weightedSum(number, [2, 4, 8, 5, 10, 9, 7, 3, 6]) % 11) % 10) === number[9];
}

// Tells whether a 10-digit number is a valid foreigner's personal number (PNF)
function isValidPnf(number: string): boolean {
  return String(weightedSum(number, [21, 19, 17, 13, 11, 9, 7, 3, 1]) % 10) === number[9];
}

// Tells whether a 10-digit number passes the check for other registrants
function isValidOther(number: string): boolean {
  return String(mod(11 - weightedSum(number, [4, 3, 2, 7, 6, 5, 4, 3, 2]), 11)) === number[9];
}

// VAT number: 9 digits for legal entities, 10 for persons, foreigners and others, each with its own check digit
export const bgVat = defineFormat({
  code: 'VAT',
  country: 'BG',
  name: 'VAT number',
  localName: 'ИН по ДДС',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'BG175074752',
  prefix: 'BG',
  lengths: [9, 10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const valid =
      number.length === 9
        ? legalCheckDigit(number.slice(0, 8)) === number[8]
        : isValidEgn(number) || isValidPnf(number) || isValidOther(number);
    return valid ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Единен граждански номер (personal number, EGN): the birth date YYMMDD with the century in the month (+20 1800s, +40
// 2000s), a 3-digit serial and a check digit
export const egn = defineFormat({
  code: 'EGN',
  country: 'BG',
  name: 'Personal number',
  localName: 'ЕГН',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '7523169263',
  lengths: [10],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return isValidEgn(number) ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

export const BG_FORMATS = [bgVat, egn];
