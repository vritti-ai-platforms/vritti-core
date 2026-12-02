// How a legal entity can pay into a supplier's bank account: each country's own clearing schemes, described by the ISO
// 20022 codes a payment file carries (pain.001 PmtMtd, SvcLvl/Cd, LclInstrm/Cd), offered only for an account in the
// scheme's countries and currency. Mirrors commerce-service supplier-le-enrollments/payment-methods.ts — change both
// together

// How a legal entity can pay into a supplier's bank account, as ISO 20022 codes; mirrors commerce-service payment-methods.ts
export type IsoPaymentMethod = 'TRF' | 'CHK';

export type IsoServiceLevel = 'SEPA' | 'NURG' | 'URGP' | 'SDVA' | 'INST';

export interface PaymentMethodRule {
  code: string;
  label: string;
  iso: { method: IsoPaymentMethod; serviceLevel?: IsoServiceLevel; localInstrument?: string };
  countries?: readonly string[];
  currency?: string;
  requiresFields?: readonly PaymentAccountField[];
}

export type PaymentAccountField = 'upiId';

export interface PaymentAccount {
  countryCode: string;
  currencyCode: string;
  upiId: string | null;
}

const SEPA_COUNTRIES = [
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'IS',
  'LI',
  'NO',
  'CH',
  'GB',
  'MC',
  'SM',
  'VA',
  'AD',
  'AL',
  'MD',
  'ME',
  'MK',
] as const;

const CHEQUE_COUNTRIES = ['IN', 'US', 'CA', 'GB', 'AU', 'OM', 'AE', 'SA', 'QA', 'KW', 'BH'] as const;

function domestic(
  country: string,
  currency: string,
  code: string,
  label: string,
  serviceLevel: IsoServiceLevel,
  localInstrument?: string,
): PaymentMethodRule {
  return {
    code,
    label,
    iso: { method: 'TRF', serviceLevel, ...(localInstrument ? { localInstrument } : {}) },
    countries: [country],
    currency,
  };
}

export const PAYMENT_METHODS: readonly PaymentMethodRule[] = [
  // India — RBI: NEFT (deferred net), RTGS, IMPS and UPI (NPCI, instant)
  domestic('IN', 'INR', 'IN_NEFT', 'NEFT', 'NURG'),
  domestic('IN', 'INR', 'IN_RTGS', 'RTGS', 'URGP'),
  domestic('IN', 'INR', 'IN_IMPS', 'IMPS', 'INST'),
  { ...domestic('IN', 'INR', 'IN_UPI', 'UPI', 'INST'), requiresFields: ['upiId'] },
  // United States — Nacha ACH (CCD for business payments), Same Day ACH, Fedwire, RTP and FedNow
  domestic('US', 'USD', 'US_ACH', 'ACH', 'NURG', 'CCD'),
  domestic('US', 'USD', 'US_SAME_DAY_ACH', 'Same Day ACH', 'SDVA', 'CCD'),
  domestic('US', 'USD', 'US_FEDWIRE', 'Fedwire', 'URGP'),
  domestic('US', 'USD', 'US_INSTANT', 'RTP / FedNow', 'INST'),
  // United Kingdom — Pay.UK Faster Payments and Bacs, Bank of England CHAPS
  domestic('GB', 'GBP', 'GB_FPS', 'Faster Payments', 'INST'),
  domestic('GB', 'GBP', 'GB_BACS', 'Bacs', 'NURG'),
  domestic('GB', 'GBP', 'GB_CHAPS', 'CHAPS', 'URGP'),
  // SEPA — EPC SEPA Credit Transfer and SCT Inst, euro urgent payments through T2
  {
    code: 'SEPA_SCT',
    label: 'SEPA Credit Transfer',
    iso: { method: 'TRF', serviceLevel: 'SEPA' },
    countries: SEPA_COUNTRIES,
    currency: 'EUR',
  },
  {
    code: 'SEPA_SCT_INST',
    label: 'SEPA Instant Credit Transfer',
    iso: { method: 'TRF', serviceLevel: 'SEPA', localInstrument: 'INST' },
    countries: SEPA_COUNTRIES,
    currency: 'EUR',
  },
  {
    code: 'EUR_URGENT',
    label: 'Euro Urgent (T2)',
    iso: { method: 'TRF', serviceLevel: 'URGP' },
    countries: SEPA_COUNTRIES,
    currency: 'EUR',
  },
  // Australia — APCA Direct Entry (BECS), NPP / Osko, RBA RTGS (RITS)
  domestic('AU', 'AUD', 'AU_BECS', 'Direct Entry (BECS)', 'NURG'),
  domestic('AU', 'AUD', 'AU_NPP', 'NPP / Osko', 'INST'),
  domestic('AU', 'AUD', 'AU_RTGS', 'RTGS (RITS)', 'URGP'),
  // Canada — Payments Canada EFT (ACSS) and Lynx
  domestic('CA', 'CAD', 'CA_EFT', 'EFT', 'NURG'),
  domestic('CA', 'CAD', 'CA_LYNX', 'Lynx Wire', 'URGP'),
  // Oman — Central Bank of Oman ACH and RTGS
  domestic('OM', 'OMR', 'OM_ACH', 'Oman ACH', 'NURG'),
  domestic('OM', 'OMR', 'OM_RTGS', 'Oman RTGS', 'URGP'),
  // United Arab Emirates — CBUAE UAEFTS (RTGS) and Aani (Al Etihad Payments, instant)
  domestic('AE', 'AED', 'AE_UAEFTS', 'UAEFTS', 'URGP'),
  domestic('AE', 'AED', 'AE_AANI', 'Aani', 'INST'),
  // Saudi Arabia — SAMA SARIE (RTGS) and sarie instant payments
  domestic('SA', 'SAR', 'SA_SARIE', 'SARIE', 'URGP'),
  domestic('SA', 'SAR', 'SA_SARIE_INSTANT', 'sarie Instant', 'INST'),
  // Qatar — QCB QA-RTGS and Fawran (instant)
  domestic('QA', 'QAR', 'QA_RTGS', 'QA-RTGS', 'URGP'),
  domestic('QA', 'QAR', 'QA_FAWRAN', 'Fawran', 'INST'),
  // Kuwait — CBK KASSIP (RTGS) and WAMD (KNET, instant)
  domestic('KW', 'KWD', 'KW_KASSIP', 'KASSIP', 'URGP'),
  domestic('KW', 'KWD', 'KW_WAMD', 'WAMD', 'INST'),
  // Bahrain — CBB RTGS, BENEFIT Fawri (deferred) and Fawri+ (instant)
  domestic('BH', 'BHD', 'BH_RTGS', 'Bahrain RTGS', 'URGP'),
  domestic('BH', 'BHD', 'BH_FAWRI', 'Fawri', 'NURG'),
  domestic('BH', 'BHD', 'BH_FAWRI_PLUS', 'Fawri+', 'INST'),
  // Cheques drawn in the account's currency where they still clear
  { code: 'CHEQUE', label: 'Cheque', iso: { method: 'CHK' }, countries: CHEQUE_COUNTRIES },
  // A SWIFT wire reaches any account, in any currency
  { code: 'SWIFT', label: 'International Wire (SWIFT)', iso: { method: 'TRF', serviceLevel: 'URGP' } },
];

const METHODS_BY_CODE = new Map(PAYMENT_METHODS.map((method) => [method.code, method]));

// Whether a method can pay into the account: its country and currency are the scheme's, and the account holds every
// field the method pays to
function reaches(method: PaymentMethodRule, account: PaymentAccount): boolean {
  if (method.countries && !method.countries.includes(account.countryCode)) return false;
  if (method.currency && method.currency !== account.currencyCode) return false;
  return (method.requiresFields ?? []).every((field) => Boolean(account[field]));
}

// The methods that can pay into the account, its domestic schemes first and the SWIFT wire last
export function paymentMethodsFor(account: PaymentAccount): PaymentMethodRule[] {
  return PAYMENT_METHODS.filter((method) => reaches(method, account));
}

// Whether the code names a method that can pay into the account
export function canPayWith(code: string, account: PaymentAccount): boolean {
  const method = METHODS_BY_CODE.get(code);
  return method !== undefined && reaches(method, account);
}

// Names what stops a method paying into the account — its country, its currency, or a field the method pays to
export function fieldBlocking(
  code: string,
  account: PaymentAccount,
): 'countryCode' | 'currencyCode' | PaymentAccountField | null {
  const method = METHODS_BY_CODE.get(code);
  if (!method) return null;
  if (method.countries && !method.countries.includes(account.countryCode)) return 'countryCode';
  if (method.currency && method.currency !== account.currencyCode) return 'currencyCode';
  return (method.requiresFields ?? []).find((field) => !account[field]) ?? null;
}

// The account fields a method pays to, none for an unknown code
export function fieldsRequiredBy(code: string): readonly PaymentAccountField[] {
  return METHODS_BY_CODE.get(code)?.requiresFields ?? [];
}

// A method's name, the code itself when unknown
export function paymentMethodLabel(code: string): string {
  return METHODS_BY_CODE.get(code)?.label ?? code;
}

export const PAYMENT_METHOD_CODES = PAYMENT_METHODS.map((method) => method.code);

export const PAYMENT_METHOD_OPTIONS = PAYMENT_METHODS.map((method) => ({ value: method.code, label: method.label }));
