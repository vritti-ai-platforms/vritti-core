// What a number identifies; one format may serve several
export const NumberKindValues = {
  // A registration for a tax charged on sales (VAT, GST, sales tax)
  TAX_REGISTRATION: 'TAX_REGISTRATION',
  // An income tax identification number
  TAX_ID: 'TAX_ID',
  PERSON_ID: 'PERSON_ID',
  COMPANY_ID: 'COMPANY_ID',
} as const;
export type NumberKind = (typeof NumberKindValues)[keyof typeof NumberKindValues];

// Who holds a number: a person, or a company (any organisation)
export const NumberHolderValues = {
  PERSON: 'PERSON',
  COMPANY: 'COMPANY',
} as const;
export type NumberHolder = (typeof NumberHolderValues)[keyof typeof NumberHolderValues];

// Why a number was refused
export const NumberErrorValues = {
  LENGTH: 'LENGTH',
  FORMAT: 'FORMAT',
  COMPONENT: 'COMPONENT',
  CHECKSUM: 'CHECKSUM',
} as const;
export type NumberError = (typeof NumberErrorValues)[keyof typeof NumberErrorValues];

export type NumberCheck = { valid: true; value: string } | { valid: false; error: NumberError; message: string };

// One kind of number, of one country or international (country null): how to tidy, check and display it
export interface NumberFormat {
  code: string;
  country: string | null;
  name: string;
  localName?: string;
  kinds: readonly NumberKind[];
  example: string;
  // Longest stored value, its prefix included
  maxLength: number;
  compact(value: string): string;
  validate(value: string): NumberCheck;
  format(value: string): string;
}

// A number issued per region of its country, which it names
export interface RegionalNumberFormat extends NumberFormat {
  regionOf(value: string): string | null;
}
