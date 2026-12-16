import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  identifierFormat,
  identifierFormats,
  numberFormat,
  numberFormatCodes,
  numberFormats,
  supportedCountries,
} from '../index.ts';
import { NumberHolderValues, NumberKindValues } from '../types.ts';
import { aeTrn, bhVat, omVat, saVat } from './gcc.ts';
import { duns, lei } from './international.ts';
import { ein } from './us.ts';

describe('US EIN', () => {
  it('accepts an EIN from an IRS prefix and displays it XX-XXXXXXX', () => {
    assert.deepEqual(ein.validate('91-1144442'), { valid: true, value: '911144442' });
    assert.equal(ein.format('911144442'), '91-1144442');
  });

  it('refuses a prefix the IRS does not assign', () => {
    const check = ein.validate('07-1144442');
    assert.equal(!check.valid && check.error, 'COMPONENT');
  });
});

describe('Gulf VAT numbers', () => {
  it('Oman: keeps the OM prefix, adds it when left out, accepts a final X', () => {
    assert.deepEqual(omVat.validate('OM 1100 0060 83'), { valid: true, value: 'OM1100006083' });
    assert.deepEqual(omVat.validate('1100006083'), { valid: true, value: 'OM1100006083' });
    assert.equal(omVat.validate('OM110000378X').valid, true);
    assert.equal(omVat.validate('OM11000060AB').valid, false);
  });

  it('Saudi Arabia: 15 digits starting and ending with 3', () => {
    assert.equal(saVat.validate('300000000000003').valid, true);
    const check = saVat.validate('310000000000002');
    assert.equal(!check.valid && check.error, 'COMPONENT');
  });

  it('UAE and Bahrain: 15 digits', () => {
    assert.equal(aeTrn.validate('100 0000 0000 0003').valid, true);
    assert.equal(aeTrn.validate('10000000000000').valid, false);
    assert.equal(bhVat.validate('200000000000002').valid, true);
  });
});

describe('international numbers', () => {
  it('LEI: refuses a typo', () => {
    assert.equal(lei.validate('213800KUD8LAJWSQ9D15').valid, true);
    assert.equal(lei.validate('213800KUD8LXJWSQ9D15').valid, false);
  });

  it('D-U-N-S: 9 digits', () => {
    assert.equal(duns.validate('12-345-6789').valid, true);
    assert.equal(duns.validate('12345678').valid, false);
  });
});

describe('registry', () => {
  it('finds formats by country, code and kind, international ones in every country', () => {
    assert.equal(numberFormat('DE', 'VAT')?.country, 'DE');
    assert.equal(numberFormat('OM', 'GSTIN'), undefined);
    assert.equal(numberFormat('IN', 'LEI'), lei);
    assert.deepEqual(
      numberFormats('IN', NumberKindValues.TAX_REGISTRATION).map((format) => format.code),
      ['GSTIN'],
    );
  });

  it('lists the countries it covers', () => {
    assert.equal(supportedCountries().length, 48);
  });
});

describe('refusals beyond the EU', () => {
  const typos: [string, string, string][] = [
    ['CH', 'VAT', 'CHE-107.787.578 IVA'],
    ['CH', 'UID', 'CHE-100.155.213'],
    ['NO', 'VAT', 'NO 995 525 829 MVA'],
    ['CA', 'BN', '123456783'],
    ['AU', 'ABN', '99 999 999 999'],
    ['NZ', 'IRD', '136410133'],
    ['JP', 'CN', '2-8356-7825-6246'],
    ['CN', 'USCC', 'A1110000600037341L'],
    ['BR', 'CNPJ', '16.727.230/0001-98'],
    ['TR', 'VKN', '4540536921'],
    ['SG', 'UEN', '123456'],
    ['ZA', 'VAT', '3000000000'],
    ['ZA', 'TIN', '2449/494/16/0'],
    ['MX', 'RFC', 'GODE 561331 GR8'],
  ];
  for (const [country, code, number] of typos) {
    it(`refuses ${country} ${code} ${number}`, () => {
      assert.equal(numberFormat(country, code)?.validate(number).valid, false);
    });
  }

  it('stores Swiss and Norwegian VAT numbers with their prefix and suffix', () => {
    assert.deepEqual(numberFormat('CH', 'VAT')?.validate('CHE-107.787.577 IVA'), {
      valid: true,
      value: 'CHE107787577IVA',
    });
    assert.equal(numberFormat('CH', 'VAT')?.format('CHE107787577MWST'), 'CHE-107.787.577 MWST');
    assert.deepEqual(numberFormat('NO', 'VAT')?.validate('995 525 828 MVA'), { valid: true, value: 'NO995525828MVA' });
  });
});

describe('identifier formats', () => {
  const codes = (country: string, holder: 'PERSON' | 'COMPANY') =>
    identifierFormats(country, holder).map((format) => format.code);

  it('gives a person personal and tax numbers, never business-only ones', () => {
    assert.deepEqual(codes('IN', NumberHolderValues.PERSON), ['PAN', 'AADHAAR', 'EPIC']);
    assert.deepEqual(codes('US', NumberHolderValues.PERSON), ['SSN', 'ITIN']);
    assert.deepEqual(codes('ZA', NumberHolderValues.PERSON), ['TIN', 'ID']);
    assert.deepEqual(codes('GB', NumberHolderValues.PERSON), ['UTR', 'NINO']);
    assert.deepEqual(codes('AE', NumberHolderValues.PERSON), ['EMIRATES_ID']);
  });

  it('gives a company company and tax numbers, never person-only ones, international ones included', () => {
    assert.deepEqual(codes('IN', NumberHolderValues.COMPANY), ['PAN', 'CIN', 'LLPIN', 'UDYAM', 'LEI', 'DUNS']);
    assert.deepEqual(codes('US', NumberHolderValues.COMPANY), ['EIN', 'LEI', 'DUNS']);
    assert.deepEqual(codes('GB', NumberHolderValues.COMPANY), ['UTR', 'CRN', 'LEI', 'DUNS']);
    assert.deepEqual(codes('DE', NumberHolderValues.COMPANY), ['LEI', 'DUNS']);
  });

  it('accepts the example of every format', () => {
    const refused = supportedCountries().flatMap((country) =>
      numberFormats(country)
        .filter((format) => !format.validate(format.example).valid)
        .map((format) => `${country} ${format.code} ${format.example}`),
    );
    assert.deepEqual(refused, []);
  });

  it('leaves out sales tax registrations that identify nobody', () => {
    assert.equal(identifierFormat('DE', NumberHolderValues.COMPANY, 'VAT'), undefined);
    assert.equal(identifierFormat('ES', NumberHolderValues.PERSON, 'VAT')?.code, 'VAT');
  });

  it('lists every tax ID code once', () => {
    const taxIds = numberFormatCodes(NumberKindValues.TAX_ID);
    assert.ok(taxIds.includes('PAN') && taxIds.includes('EIN'));
    assert.equal(new Set(taxIds).size, taxIds.length);
  });
});

describe('identifiers without a check digit', () => {
  it('India LLPIN: 3 letters and 4 digits, displayed AAB-1234', () => {
    const llpin = numberFormat('IN', 'LLPIN');
    assert.deepEqual(llpin?.validate('aab-1234'), { valid: true, value: 'AAB1234' });
    assert.equal(llpin?.format('AAB1234'), 'AAB-1234');
    assert.equal(llpin?.validate('AA-12345').valid, false);
  });

  it('Oman civil number: 8 digits, leading zeros restored, never all zeros', () => {
    const civil = numberFormat('OM', 'CIVIL_NUMBER');
    assert.deepEqual(civil?.validate('1'), { valid: true, value: '00000001' });
    assert.equal(civil?.validate('123456789').valid, false);
    assert.equal(civil?.validate('00000000').valid, false);
  });
});

describe('Romania trade register number', () => {
  const onrc = numberFormat('RO', 'ONRC');

  it('stores an old-style number from its parts however they are separated', () => {
    assert.deepEqual(onrc?.validate('J5/2916/03.09.1993'), { valid: true, value: 'J05/2916/1993' });
    assert.deepEqual(onrc?.validate('J40 14850 2021'), { valid: true, value: 'J40/14850/2021' });
    assert.deepEqual(onrc?.validate('F 26 1132/2007'), { valid: true, value: 'F26/1132/2007' });
  });

  it('refuses an old-style number typed with no separators, which cannot be split', () => {
    assert.equal(onrc?.validate('J4012342020').valid, false);
  });

  it('checks a new-style number by its check digit', () => {
    assert.deepEqual(onrc?.validate('J-2018-001312-15-8'), { valid: true, value: 'J2018001312158' });
    const typo = onrc?.validate('J2018001312157');
    assert.equal(typo?.valid === false && typo.error, 'CHECKSUM');
  });
});
