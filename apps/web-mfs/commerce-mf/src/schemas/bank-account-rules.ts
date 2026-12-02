// The account fields whose rules depend on the bank country, as normalized for saving. Mirrors commerce-service
// party-bank-accounts/bank-account-rules.ts — change both together
export interface BankAccountDetails {
  countryCode: string;
  accountNumber: string;
  iban: string | null;
  bankCode: string | null;
  upiId: string | null;
  bankName: string;
  branchName: string | null;
  swiftCode: string | null;
}

export type BankDetailField = Exclude<keyof BankAccountDetails, 'countryCode'>;

export interface BankDetailRule {
  label: string;
  required: boolean;
  placeholder?: string;
  format?: { valid: (value: string) => boolean; message: string };
}

// What a bank country takes: always an account number and the bank's name, then the fields its payments use. `ibanCarries` names the part
// of the country's IBAN that repeats the other fields, so the two can't disagree
export interface BankCountryProfile {
  accountNumber: BankDetailRule;
  iban?: BankDetailRule;
  bankCode?: BankDetailRule;
  upiId?: BankDetailRule;
  bankName: BankDetailRule;
  branchName: BankDetailRule;
  swiftCode: BankDetailRule;
  ibanCarries?: 'account' | 'sortCodeAndAccount';
}

type BankDetailGap = { field: BankDetailField; message: string };

export const BANK_DETAIL_FIELDS: BankDetailField[] = [
  'accountNumber',
  'bankCode',
  'iban',
  'upiId',
  'bankName',
  'branchName',
  'swiftCode',
];

// IBAN length by country, from the SWIFT IBAN registry (ISO 13616); a country in it is an IBAN country
const IBAN_LENGTHS: Record<string, number> = {
  AD: 24,
  AE: 23,
  AL: 28,
  AT: 20,
  AZ: 28,
  BA: 20,
  BE: 16,
  BG: 22,
  BH: 22,
  BI: 27,
  BR: 29,
  BY: 28,
  CH: 21,
  CR: 22,
  CY: 28,
  CZ: 24,
  DE: 22,
  DJ: 27,
  DK: 18,
  DO: 28,
  EE: 20,
  EG: 29,
  ES: 24,
  FI: 18,
  FK: 18,
  FO: 18,
  FR: 27,
  GB: 22,
  GE: 22,
  GI: 23,
  GL: 18,
  GR: 27,
  GT: 28,
  HN: 28,
  HR: 21,
  HU: 28,
  IE: 22,
  IL: 23,
  IQ: 23,
  IS: 26,
  IT: 27,
  JO: 30,
  KW: 30,
  KZ: 20,
  LB: 28,
  LC: 32,
  LI: 21,
  LT: 20,
  LU: 20,
  LV: 21,
  LY: 25,
  MC: 27,
  MD: 24,
  ME: 22,
  MK: 19,
  MN: 20,
  MR: 27,
  MT: 31,
  MU: 30,
  NI: 28,
  NL: 18,
  NO: 15,
  OM: 23,
  PK: 24,
  PL: 28,
  PS: 29,
  PT: 25,
  QA: 29,
  RO: 24,
  RS: 22,
  RU: 33,
  SA: 24,
  SC: 31,
  SD: 18,
  SE: 24,
  SI: 19,
  SK: 24,
  SM: 27,
  SO: 23,
  ST: 25,
  SV: 28,
  TL: 23,
  TN: 24,
  TR: 26,
  UA: 29,
  VA: 22,
  VG: 24,
  XK: 20,
  YE: 30,
};

// An example IBAN per country, from the IBAN registry, for the field's placeholder
const IBAN_EXAMPLES: Record<string, string> = {
  AD: 'AD1400080001001234567890',
  AE: 'AE460090000000123456789',
  AL: 'AL35202111090000000001234567',
  AT: 'AT483200000012345864',
  AZ: 'AZ77VTBA00000000001234567890',
  BA: 'BA393385804800211234',
  BE: 'BE71096123456769',
  BG: 'BG19STSA93000123456789',
  BH: 'BH02CITI00001077181611',
  BI: 'BI1320001100010000123456789',
  BR: 'BR1500000000000010932840814P2',
  BY: 'BY86AKBB10100000002966000000',
  CH: 'CH5604835012345678009',
  CR: 'CR23015108410026012345',
  CY: 'CY21002001950000357001234567',
  CZ: 'CZ5508000000001234567899',
  DE: 'DE75512108001245126199',
  DJ: 'DJ2110002010010409943020008',
  DK: 'DK9520000123456789',
  DO: 'DO22ACAU00000000000123456789',
  EE: 'EE471000001020145685',
  EG: 'EG800002000156789012345180002',
  ES: 'ES7921000813610123456789',
  FI: 'FI1410093000123458',
  FK: 'FK12SC987654321098',
  FO: 'FO0664600004330406',
  FR: 'FR7630006000011234567890189',
  GB: 'GB42BARC20036255555555',
  GE: 'GE60NB0000000123456789',
  GI: 'GI56XAPO000001234567890',
  GL: 'GL9264710002171039',
  GR: 'GR9608100010000001234567890',
  GT: 'GT20AGRO00000000001234567890',
  HN: 'HN54PISA00000000000000123124',
  HR: 'HR1723600001101234565',
  HU: 'HU93116000060000000012345676',
  IE: 'IE06BOFI90008412345671',
  IL: 'IL170108000000012612345',
  IQ: 'IQ20CBIQ861800101010500',
  IS: 'IS750001121234563108962099',
  IT: 'IT60X0542811101000000123456',
  JO: 'JO71CBJO0000000000001234567890',
  KW: 'KW81CBKU0000000000001234560101',
  KZ: 'KZ244350000012344567',
  LB: 'LB92000700000000123123456123',
  LC: 'LC14BOSL123456789012345678901234',
  LI: 'LI7408806123456789012',
  LT: 'LT601010012345678901',
  LU: 'LU120010001234567891',
  LV: 'LV97HABA0012345678910',
  LY: 'LY38021001000000123456789',
  MC: 'MC5810096180790123456789085',
  MD: 'MD21EX000000000001234567',
  ME: 'ME25510000012345678920',
  MK: 'MK07200002785123453',
  MN: 'MN580050099123456789',
  MR: 'MR1300020001010000123456753',
  MT: 'MT31MALT01100000000000000000123',
  MU: 'MU43BOMM0101123456789101000MUR',
  NI: 'NI79BAMC00000000000003123123',
  NL: 'NL02ABNA0123456789',
  NO: 'NO8330001234567',
  OM: 'OM040280000012345678901',
  PK: 'PK36SCBL0000001123456702',
  PL: 'PL10105000997603123456789123',
  PS: 'PS92PALS000000000400123456702',
  PT: 'PT50003310311234567890197',
  QA: 'QA54QNBA000000000000693123456',
  RO: 'RO66BACX0000001234567890',
  RS: 'RS35105008123123123173',
  RU: 'RU0204452560040702810412345678901',
  SA: 'SA4420000001234567891234',
  SC: 'SC74MCBL01031234567890123456USD',
  SD: 'SD8811123456789012',
  SE: 'SE7280000810340009783242',
  SI: 'SI56192001234567892',
  SK: 'SK8975000000000012345671',
  SM: 'SM76P0854009812123456789123',
  SO: 'SO061000001123123456789',
  ST: 'ST23000200000289355710148',
  SV: 'SV43ACAT00000000000000123123',
  TL: 'TL380010012345678910106',
  TN: 'TN5904018104004942712345',
  TR: 'TR190006200009112345678901',
  UA: 'UA903052992990004149123456789',
  VA: 'VA59001123000012345678',
  VG: 'VG07ABVI0000000123456789',
  XK: 'XK051212012345678906',
  YE: 'YE20ALMF0000000000001234560101',
};

function matches(pattern: RegExp): (value: string) => boolean {
  return (value) => pattern.test(value);
}

// The ABA routing number check: digits weighted 3, 7, 1 in turn sum to a multiple of 10
function abaRoutingValid(value: string): boolean {
  if (!/^\d{9}$/.test(value)) return false;
  const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1];
  const sum = [...value].reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
  return sum % 10 === 0;
}

// The ISO 7064 MOD 97-10 check every IBAN carries: the country and check digits moved to the end, letters as 10–35,
// leave remainder 1
function ibanChecksumValid(iban: string): boolean {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const char of rearranged) {
    const value = Number.parseInt(char, 36);
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97;
  }
  return remainder === 1;
}

function accountNumberRule(pattern: RegExp, message: string, placeholder: string): BankDetailRule {
  return { label: 'Account Number', required: true, placeholder, format: { valid: matches(pattern), message } };
}

function bankCodeRule(
  label: string,
  valid: (value: string) => boolean,
  message: string,
  placeholder: string,
): BankDetailRule {
  return { label, required: true, placeholder, format: { valid, message } };
}

const IBAN_RULE: BankDetailRule = { label: 'IBAN', required: true };

const SWIFT_PATTERN = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

// The bank's name, always; its branch where the bank code names one (IFSC, sort code, BSB, transit); its SWIFT / BIC
// where nothing else routes a payment to it
function bankFields({ branch, swift }: { branch: boolean; swift: boolean }) {
  return {
    bankName: { label: 'Bank Name', required: true },
    branchName: { label: 'Branch', required: branch },
    swiftCode: {
      label: 'SWIFT / BIC',
      required: swift,
      format: { valid: matches(SWIFT_PATTERN), message: 'Enter an 8 or 11 character SWIFT / BIC code' },
    },
  };
}

const NAMED_BRANCH = bankFields({ branch: true, swift: false });

const ANY_BRANCH = bankFields({ branch: false, swift: false });

// Countries with their own rules — account number formats from each country's payment rules (RBI, Nacha, Pay.UK, APCA,
// Payments Canada) and, in the Gulf, the account part of the central bank's IBAN
const COUNTRY_PROFILES: Record<string, BankCountryProfile> = {
  IN: {
    ...NAMED_BRANCH,
    accountNumber: accountNumberRule(/^\d{9,18}$/, 'Enter 9 to 18 digits', 'e.g. 50100123456789'),
    bankCode: bankCodeRule(
      'IFSC Code',
      matches(/^[A-Z]{4}0[A-Z0-9]{6}$/),
      'Enter an 11 character IFSC code',
      'e.g. HDFC0001234',
    ),
    upiId: {
      label: 'UPI ID',
      required: false,
      placeholder: 'e.g. acme@hdfcbank',
      format: { valid: matches(/^[\w.-]+@[A-Za-z]+$/), message: 'Enter a UPI ID like name@bank' },
    },
  },
  US: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^\d{4,17}$/, 'Enter 4 to 17 digits', 'e.g. 000123456789'),
    bankCode: bankCodeRule(
      'Routing Number',
      abaRoutingValid,
      'Enter a valid 9 digit ABA routing number',
      'e.g. 021000021',
    ),
  },
  GB: {
    ...NAMED_BRANCH,
    accountNumber: accountNumberRule(/^\d{8}$/, 'Enter 8 digits', 'e.g. 31926819'),
    bankCode: bankCodeRule('Sort Code', matches(/^\d{2}-?\d{2}-?\d{2}$/), 'Enter a 6 digit sort code', 'e.g. 60-16-13'),
    iban: { ...IBAN_RULE, required: false },
    ibanCarries: 'sortCodeAndAccount',
  },
  AU: {
    ...NAMED_BRANCH,
    accountNumber: accountNumberRule(/^\d{1,9}$/, 'Enter up to 9 digits', 'e.g. 12345678'),
    bankCode: bankCodeRule('BSB', matches(/^\d{3}-?\d{3}$/), 'Enter a 6 digit BSB', 'e.g. 062-000'),
  },
  CA: {
    ...NAMED_BRANCH,
    accountNumber: accountNumberRule(/^\d{5,12}$/, 'Enter 5 to 12 digits', 'e.g. 1234567'),
    bankCode: bankCodeRule(
      'Transit & Institution',
      matches(/^\d{5}-?\d{3}$/),
      'Enter the 5 digit transit and 3 digit institution numbers',
      'e.g. 12345-003',
    ),
  },
  OM: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^\d{1,16}$/, 'Enter up to 16 digits', 'e.g. 1299123456'),
    iban: IBAN_RULE,
    ibanCarries: 'account',
  },
  AE: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^\d{1,16}$/, 'Enter up to 16 digits', 'e.g. 1299123456'),
    iban: IBAN_RULE,
    ibanCarries: 'account',
  },
  SA: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^[A-Z0-9]{1,18}$/, 'Enter up to 18 letters or digits', 'e.g. 608010167519'),
    iban: IBAN_RULE,
  },
  QA: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^[A-Z0-9]{1,21}$/, 'Enter up to 21 letters or digits', 'e.g. 0693123456'),
    iban: IBAN_RULE,
  },
  KW: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^[A-Z0-9]{1,22}$/, 'Enter up to 22 letters or digits', 'e.g. 1234560101'),
    iban: IBAN_RULE,
  },
  BH: {
    ...ANY_BRANCH,
    accountNumber: accountNumberRule(/^[A-Z0-9]{1,14}$/, 'Enter up to 14 letters or digits', 'e.g. 00001299123456'),
    iban: IBAN_RULE,
  },
};

const ACCOUNT_NUMBER_RULE: BankDetailRule = { label: 'Account Number', required: true };

// Other IBAN countries (SEPA and the rest of the registry) pay by IBAN; the domestic account number is kept beside it
const IBAN_PROFILE: BankCountryProfile = { ...ANY_BRANCH, accountNumber: ACCOUNT_NUMBER_RULE, iban: IBAN_RULE };

// Countries without IBANs: the account number, the bank's SWIFT / BIC and, where it has one, its national code
const DEFAULT_PROFILE: BankCountryProfile = {
  ...bankFields({ branch: false, swift: true }),
  accountNumber: ACCOUNT_NUMBER_RULE,
  bankCode: { label: 'Bank Code', required: false },
};

const UNUSED_FIELD_LABELS: Record<BankDetailField, string> = {
  accountNumber: 'An account number',
  iban: 'An IBAN',
  bankCode: 'A bank code',
  upiId: 'A UPI ID',
  bankName: 'A bank name',
  branchName: 'A branch',
  swiftCode: 'A SWIFT / BIC code',
};

// The account fields a bank country takes; before a country is picked, the general set
export function bankCountryProfile(countryCode: string | undefined): BankCountryProfile {
  if (!countryCode) return DEFAULT_PROFILE;
  return COUNTRY_PROFILES[countryCode] ?? (countryCode in IBAN_LENGTHS ? IBAN_PROFILE : DEFAULT_PROFILE);
}

// What is wrong with an IBAN for the bank country: its shape, its country, its length, then its check digits
function ibanProblem(iban: string, countryCode: string): string | null {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return 'Enter a valid IBAN';
  if (!iban.startsWith(countryCode)) return `Use an IBAN from ${countryCode}`;
  const length = IBAN_LENGTHS[countryCode];
  if (iban.length !== length) return `An IBAN from ${countryCode} has ${length} characters`;
  if (!ibanChecksumValid(iban)) return "The IBAN's check digits don't match; check it for a typo";
  return null;
}

// Whether a valid IBAN repeats the account's other fields: in Oman and the UAE its last 16 digits are the account
// number padded with zeros, in the UK it ends with the sort code and the account number
function ibanContradicts(profile: BankCountryProfile, details: BankAccountDetails, iban: string): string | null {
  const stripZeros = (value: string) => value.replace(/^0+/, '');
  if (profile.ibanCarries === 'account' && stripZeros(iban.slice(7)) !== stripZeros(details.accountNumber)) {
    return 'This IBAN is for a different account number';
  }
  if (
    profile.ibanCarries === 'sortCodeAndAccount' &&
    iban.slice(8) !== `${(details.bankCode ?? '').replace(/-/g, '')}${details.accountNumber}`
  ) {
    return 'This IBAN is for a different sort code or account number';
  }
  return null;
}

// What is wrong with an account's details for its bank country, one entry per field: a field the country doesn't use,
// a required one missing, a value in the wrong format, a SWIFT / BIC of another country, or an IBAN that is invalid or
// names another account
export function bankAccountGaps(details: BankAccountDetails): BankDetailGap[] {
  const profile = bankCountryProfile(details.countryCode);
  const gaps: BankDetailGap[] = [];
  for (const field of BANK_DETAIL_FIELDS) {
    const rule = profile[field];
    const value = details[field];
    if (!rule) {
      if (value)
        gaps.push({ field, message: `${UNUSED_FIELD_LABELS[field]} isn't used for banks in ${details.countryCode}` });
    } else if (!value) {
      if (rule.required) gaps.push({ field, message: `${rule.label} is required` });
    } else if (rule.format && !rule.format.valid(value)) {
      gaps.push({ field, message: rule.format.message });
    }
  }
  if (details.swiftCode && !gaps.some((gap) => gap.field === 'swiftCode')) {
    if (details.swiftCode.slice(4, 6) !== details.countryCode) {
      gaps.push({ field: 'swiftCode', message: `Use a SWIFT / BIC code from ${details.countryCode}` });
    }
  }
  if (profile.iban && details.iban && !gaps.some((gap) => gap.field === 'iban')) {
    const message =
      ibanProblem(details.iban, details.countryCode) ??
      (gaps.length === 0 ? ibanContradicts(profile, details, details.iban) : null);
    if (message) gaps.push({ field: 'iban', message });
  }
  return gaps;
}

// The country's example IBAN in print form, four characters a group, as a placeholder
export function ibanPlaceholder(countryCode: string): string | undefined {
  const example = IBAN_EXAMPLES[countryCode];
  return example ? `e.g. ${example.replace(/(.{4})(?=.)/g, '$1 ')}` : undefined;
}
