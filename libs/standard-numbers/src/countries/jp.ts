import { defineFormat, fail, isDigits } from '../define.ts';
import { NumberErrorValues, NumberKindValues } from '../types.ts';

// Check digit (the first digit) over the other 12, weighted 1 and 2 from the right, modulo 9
function corporateCheckDigit(digits: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += (i % 2 === 0 ? 1 : 2) * Number(digits[11 - i]);
  return String(9 - (sum % 9));
}

// Corporate Number (法人番号): 13 digits, the first a check digit
export const jpCorporateNumber = defineFormat({
  code: 'CN',
  country: 'JP',
  name: 'Corporate Number',
  localName: '法人番号',
  kinds: [NumberKindValues.COMPANY_ID, NumberKindValues.TAX_ID],
  example: '5-8356-7825-6246',
  lengths: [13],
  check: (number) => {
    if (!isDigits(number)) return fail(NumberErrorValues.FORMAT);
    return corporateCheckDigit(number.slice(1)) === number[0] ? null : fail(NumberErrorValues.CHECKSUM);
  },
});

// Qualified invoice registration number (登録番号): T and 13 digits — a corporation's is its Corporate Number; the
// check rule of a sole proprietor's is not published, so only the shape is checked
export const jpInvoiceRegistration = defineFormat({
  code: 'INVOICE_REGISTRATION',
  country: 'JP',
  name: 'Invoice registration number',
  localName: '登録番号',
  kinds: [NumberKindValues.TAX_REGISTRATION],
  example: 'T5835678256246',
  prefix: 'T',
  lengths: [13],
  check: (number) => (isDigits(number) ? null : fail(NumberErrorValues.FORMAT)),
});

export const JP_FORMATS = [jpInvoiceRegistration, jpCorporateNumber];
