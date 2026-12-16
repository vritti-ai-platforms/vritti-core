import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// VAT identification number (VATIN): OM and 10 characters, the last a digit or X; its check digit is not published,
// so only the shape is checked
export const omVat = defineFormat({
  code: 'VAT',
  country: 'OM',
  name: 'VAT number',
  localName: 'VATIN',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'OM1100006083',
  prefix: 'OM',
  lengths: [10],
  check: (number) => (/^\d{9}[\dX]$/.test(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// Tax Registration Number: 15 digits, as the Federal Tax Authority documents it
export const aeTrn = defineFormat({
  code: 'TRN',
  country: 'AE',
  name: 'TRN',
  localName: 'Tax Registration Number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '100000000000003',
  lengths: [15],
  check: (number) => (isDigits(number) ? null : fail(NumberErrorValues.FORMAT)),
});

// VAT registration number: 15 digits, the first and last 3 (ZATCA rule BR-KSA-40)
export const saVat = defineFormat({
  code: 'VAT',
  country: 'SA',
  name: 'VAT number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '300000000000003',
  droppedPrefixes: ['SA'],
  lengths: [15],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return number[0] === '3' && number[14] === '3'
      ? null
      : fail(NumberErrorValues.COMPONENT, 'A Saudi VAT number starts and ends with 3');
  },
});

// VAT account number: 15 digits, as the National Bureau for Revenue documents it
export const bhVat = defineFormat({
  code: 'VAT',
  country: 'BH',
  name: 'VAT number',
  localName: 'VAT account number',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: '200000000000002',
  droppedPrefixes: ['BH'],
  lengths: [15],
  check: (number) => (isDigits(number) ? null : fail(NumberErrorValues.FORMAT)),
});

export const GCC_FORMATS = [omVat, aeTrn, saVat, bhVat];
