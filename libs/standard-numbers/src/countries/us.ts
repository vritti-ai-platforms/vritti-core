import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// The prefixes the IRS assigns EINs from (irs.gov, "How EINs are assigned and valid EIN prefixes")
const EIN_PREFIXES = new Set([
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
  '16',
  '20',
  '21',
  '22',
  '23',
  '24',
  '25',
  '26',
  '27',
  '30',
  '31',
  '32',
  '33',
  '34',
  '35',
  '36',
  '37',
  '38',
  '39',
  '40',
  '41',
  '42',
  '43',
  '44',
  '45',
  '46',
  '47',
  '48',
  '50',
  '51',
  '52',
  '53',
  '54',
  '55',
  '56',
  '57',
  '58',
  '59',
  '60',
  '61',
  '62',
  '63',
  '64',
  '65',
  '66',
  '67',
  '68',
  '71',
  '72',
  '73',
  '74',
  '75',
  '76',
  '77',
  '80',
  '81',
  '82',
  '83',
  '84',
  '85',
  '86',
  '87',
  '88',
  '90',
  '91',
  '92',
  '93',
  '94',
  '95',
  '98',
  '99',
]);

// Employer Identification Number: 9 digits from one of the IRS's prefixes, written XX-XXXXXXX
export const ein = defineFormat({
  code: 'EIN',
  country: 'US',
  name: 'EIN',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.COMPANY_ID],
  example: '91-1144442',
  lengths: [9],
  display: (number) => `${number.slice(0, 2)}-${number.slice(2)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return EIN_PREFIXES.has(number.slice(0, 2))
      ? null
      : fail(NumberErrorValues.COMPONENT, `${number.slice(0, 2)} is not a prefix the IRS assigns EINs from`);
  },
});

// Numbers the Social Security Administration voided after they were printed on sample cards
const SSN_VOIDED = new Set(['078051120', '219099999', '457555462']);

// Social Security Number: a 3-digit area, a 2-digit group and a 4-digit serial; no check digit, but never area 000,
// 666 or 900–999, group 00 or serial 0000
export const ssn = defineFormat({
  code: 'SSN',
  country: 'US',
  name: 'SSN',
  localName: 'Social Security Number',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '536-90-4399',
  lengths: [9],
  display: (number) => `${number.slice(0, 3)}-${number.slice(3, 5)}-${number.slice(5)}`,
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    const area = number.slice(0, 3);
    const issued =
      area !== '000' &&
      area !== '666' &&
      area[0] !== '9' &&
      number.slice(3, 5) !== '00' &&
      number.slice(5) !== '0000' &&
      !SSN_VOIDED.has(number);
    return issued ? null : fail(NumberErrorValues.COMPONENT, 'This SSN is never issued');
  },
});

// Tells whether an ITIN's fourth and fifth digits are in a range the IRS assigns
function isItinGroup(group: number): boolean {
  return (group >= 50 && group <= 65) || (group >= 70 && group <= 88) || (group >= 90 && group <= 92) || group >= 94;
}

// Individual Taxpayer Identification Number: 9 digits starting 9, the fourth and fifth in the ranges the IRS assigns
export const itin = defineFormat({
  code: 'ITIN',
  country: 'US',
  name: 'ITIN',
  localName: 'Individual Taxpayer Identification Number',
  kinds: [NumberKindValues.TAX_ID, NumberKindValues.PERSON_ID],
  example: '912-90-3456',
  lengths: [9],
  display: (number) => `${number.slice(0, 3)}-${number.slice(3, 5)}-${number.slice(5)}`,
  check: (number) => {
    if (!isDigits(number) || number[0] !== '9') return fail(NumberErrorValues.FORMAT);
    return isItinGroup(Number(number.slice(3, 5))) ? null : fail(NumberErrorValues.COMPONENT);
  },
});

export const US_FORMATS = [ein, ssn, itin];
