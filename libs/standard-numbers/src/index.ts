import { AT_FORMATS } from './countries/at.ts';
import { AU_FORMATS } from './countries/au.ts';
import { BE_FORMATS } from './countries/be.ts';
import { BG_FORMATS } from './countries/bg.ts';
import { BR_FORMATS } from './countries/br.ts';
import { CA_FORMATS } from './countries/ca.ts';
import { CH_FORMATS } from './countries/ch.ts';
import { CN_FORMATS } from './countries/cn.ts';
import { CY_FORMATS } from './countries/cy.ts';
import { CZ_FORMATS } from './countries/cz.ts';
import { DE_FORMATS } from './countries/de.ts';
import { DK_FORMATS } from './countries/dk.ts';
import { EE_FORMATS } from './countries/ee.ts';
import { ES_FORMATS } from './countries/es.ts';
import { FI_FORMATS } from './countries/fi.ts';
import { FR_FORMATS } from './countries/fr.ts';
import { GB_FORMATS } from './countries/gb.ts';
import { GCC_FORMATS } from './countries/gcc.ts';
import { GR_FORMATS } from './countries/gr.ts';
import { HR_FORMATS } from './countries/hr.ts';
import { HU_FORMATS } from './countries/hu.ts';
import { IE_FORMATS } from './countries/ie.ts';
import { IN_FORMATS } from './countries/in.ts';
import { INTERNATIONAL_FORMATS } from './countries/international.ts';
import { IT_FORMATS } from './countries/it.ts';
import { JP_FORMATS } from './countries/jp.ts';
import { LT_FORMATS } from './countries/lt.ts';
import { LU_FORMATS } from './countries/lu.ts';
import { LV_FORMATS } from './countries/lv.ts';
import { MT_FORMATS } from './countries/mt.ts';
import { MX_FORMATS } from './countries/mx.ts';
import { NL_FORMATS } from './countries/nl.ts';
import { NO_FORMATS } from './countries/no.ts';
import { NZ_FORMATS } from './countries/nz.ts';
import { PL_FORMATS } from './countries/pl.ts';
import { PT_FORMATS } from './countries/pt.ts';
import { RO_FORMATS } from './countries/ro.ts';
import { SE_FORMATS } from './countries/se.ts';
import { SG_FORMATS } from './countries/sg.ts';
import { SI_FORMATS } from './countries/si.ts';
import { SK_FORMATS } from './countries/sk.ts';
import { TR_FORMATS } from './countries/tr.ts';
import { US_FORMATS } from './countries/us.ts';
import { ZA_FORMATS } from './countries/za.ts';
import {
  type NumberFormat,
  type NumberHolder,
  NumberHolderValues,
  type NumberKind,
  NumberKindValues,
  type RegionalNumberFormat,
} from './types.ts';

export { compactNumber } from './compact.ts';
export { panOfGstin } from './countries/in.ts';
export {
  type NumberCheck,
  type NumberError,
  NumberErrorValues,
  type NumberFormat,
  type NumberHolder,
  NumberHolderValues,
  type NumberKind,
  NumberKindValues,
  type RegionalNumberFormat,
} from './types.ts';

const FORMATS: readonly NumberFormat[] = [
  ...IN_FORMATS,
  ...AT_FORMATS,
  ...BE_FORMATS,
  ...BG_FORMATS,
  ...CY_FORMATS,
  ...CZ_FORMATS,
  ...DE_FORMATS,
  ...DK_FORMATS,
  ...EE_FORMATS,
  ...ES_FORMATS,
  ...FI_FORMATS,
  ...FR_FORMATS,
  ...GR_FORMATS,
  ...HR_FORMATS,
  ...HU_FORMATS,
  ...IE_FORMATS,
  ...IT_FORMATS,
  ...LT_FORMATS,
  ...LU_FORMATS,
  ...LV_FORMATS,
  ...MT_FORMATS,
  ...NL_FORMATS,
  ...PL_FORMATS,
  ...PT_FORMATS,
  ...RO_FORMATS,
  ...SE_FORMATS,
  ...SI_FORMATS,
  ...SK_FORMATS,
  ...GB_FORMATS,
  ...US_FORMATS,
  ...AU_FORMATS,
  ...BR_FORMATS,
  ...CA_FORMATS,
  ...CH_FORMATS,
  ...CN_FORMATS,
  ...JP_FORMATS,
  ...MX_FORMATS,
  ...NO_FORMATS,
  ...NZ_FORMATS,
  ...SG_FORMATS,
  ...TR_FORMATS,
  ...ZA_FORMATS,
  ...GCC_FORMATS,
  ...INTERNATIONAL_FORMATS,
];

// Lists the formats used in a country, international ones included, optionally only those of one kind
export function numberFormats(country: string, kind?: NumberKind): NumberFormat[] {
  return FORMATS.filter(
    (format) => (format.country === country || format.country === null) && (!kind || format.kinds.includes(kind)),
  );
}

// Whether a format identifies its holder: a person by a personal number or a tax number not only businesses get, a
// company by a company number or a tax number not only people get
function identifies(format: NumberFormat, holder: NumberHolder): boolean {
  const { kinds } = format;
  const taxId = kinds.includes(NumberKindValues.TAX_ID);
  if (holder === NumberHolderValues.COMPANY) {
    return kinds.includes(NumberKindValues.COMPANY_ID) || (taxId && !kinds.includes(NumberKindValues.PERSON_ID));
  }
  return kinds.includes(NumberKindValues.PERSON_ID) || (taxId && !kinds.includes(NumberKindValues.COMPANY_ID));
}

// Lists the formats that identify a person or a company in a country (PAN and Aadhaar for a person in India; PAN, LEI
// and D-U-N-S for a company there), international ones included
export function identifierFormats(country: string, holder: NumberHolder): NumberFormat[] {
  return numberFormats(country).filter((format) => identifies(format, holder));
}

// Finds a format that identifies a person or a company in a country by its code
export function identifierFormat(country: string, holder: NumberHolder, code: string): NumberFormat | undefined {
  return identifierFormats(country, holder).find((format) => format.code === code);
}

// Lists every format code of a kind, in any country, each once
export function numberFormatCodes(kind: NumberKind): string[] {
  return [...new Set(FORMATS.filter((format) => format.kinds.includes(kind)).map((format) => format.code))];
}

// Finds a format used in a country by its code, an international one included
export function numberFormat(country: string, code: string): NumberFormat | undefined {
  return FORMATS.find((format) => (format.country === country || format.country === null) && format.code === code);
}

// Lists the countries with at least one format of their own
export function supportedCountries(): string[] {
  return [...new Set(FORMATS.flatMap((format) => (format.country ? [format.country] : [])))].sort();
}

// Tells whether a format names the region its numbers are issued in
export function isRegionalFormat(format: NumberFormat): format is RegionalNumberFormat {
  return 'regionOf' in format;
}
