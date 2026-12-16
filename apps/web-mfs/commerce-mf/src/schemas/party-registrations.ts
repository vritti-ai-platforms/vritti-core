import { type NumberFormat, NumberKindValues, numberFormat, numberFormats } from '@vritti/quantum-ui/identifiers';
import type { SelectOption } from '@vritti/quantum-ui/Select';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
import { countryCodeField } from './tax-jurisdictions';

// The registration type of a number no format covers yet, kept as typed; every other type is one of the country's tax
// registration formats in @vritti/country-rules (GSTIN, VAT, ABN, TRN, …). The server checks the same
export const OTHER_REGISTRATION_TYPE = 'OTHER';

// The country's format of a registration type, for its name, example and check; none for Other or an unknown type
export function registrationFormat(countryCode: string, registrationType: string): NumberFormat | undefined {
  if (registrationType === OTHER_REGISTRATION_TYPE) return undefined;
  const format = numberFormat(countryCode, registrationType);
  return format?.kinds.includes(NumberKindValues.TAX_REGISTRATION) ? format : undefined;
}

// The tax registration types of a country to pick from, Other last
export function registrationTypeOptions(countryCode: string | undefined): SelectOption[] {
  const formats = countryCode ? numberFormats(countryCode, NumberKindValues.TAX_REGISTRATION) : [];
  return [
    ...formats.map((format) => ({ value: format.code, label: format.name, description: format.localName })),
    { value: OTHER_REGISTRATION_TYPE, label: 'Other', description: 'Kept as typed' },
  ];
}

// The name a registration type is shown under: its format's name, or Other
export function registrationTypeLabel(countryCode: string, registrationType: string): string {
  if (registrationType === OTHER_REGISTRATION_TYPE) return 'Other';
  return registrationFormat(countryCode, registrationType)?.name ?? registrationType;
}

// A stored registration number in its format's grouping (CHE-107.787.577 MWST, 91-1144442); Other as stored
export function displayRegistrationNumber(countryCode: string, registrationType: string, number: string): string {
  const format = registrationFormat(countryCode, registrationType);
  return format ? format.format(number) : number;
}

// The commerce `tax_registration_scheme` enum — how the party is registered under its number
export const REGISTRATION_SCHEMES = ['REGULAR', 'COMPOSITION', 'SEZ'] as const;
export type RegistrationScheme = (typeof REGISTRATION_SCHEMES)[number];

export const REGISTRATION_SCHEME_LABELS: Record<RegistrationScheme, string> = {
  REGULAR: 'Regular',
  COMPOSITION: 'Composition',
  SEZ: 'SEZ',
};

export const REGISTRATION_SCHEME_OPTIONS = REGISTRATION_SCHEMES.map((value) => ({
  value,
  label: REGISTRATION_SCHEME_LABELS[value],
}));

export const partyRegistrationSchema = z
  .object({
    countryCode: countryCodeField,
    jurisdictionId: z.uuid('Select a valid jurisdiction').nullish(),
    registrationNumber: z
      .string({ error: 'Registration number is required' })
      .min(1, 'Registration number is required')
      .max(50, 'Registration number cannot exceed 50 characters'),
    registrationType: z.string({ error: 'Registration type is required' }).min(1, 'Registration type is required'),
    scheme: z.enum(REGISTRATION_SCHEMES),
    isPrimary: z.boolean(),
    eInvoicingRequired: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const check = registrationFormat(data.countryCode, data.registrationType)?.validate(data.registrationNumber);
    if (check && !check.valid) ctx.addIssue({ code: 'custom', path: ['registrationNumber'], message: check.message });
  });

export type PartyRegistrationFormData = z.infer<typeof partyRegistrationSchema>;

export interface PartyRegistrationPayload {
  countryCode: string;
  jurisdictionId: string | null;
  registrationNumber: string;
  registrationType: string;
  scheme: RegistrationScheme;
  isPrimary: boolean;
  // Only a company's registration takes it
  eInvoicingRequired?: boolean;
}

export interface PartyTaxRegistrationRow {
  id: string;
  countryCode: string;
  jurisdictionId: string | null;
  jurisdictionName: string | null;
  registrationNumber: string;
  registrationType: string;
  scheme: RegistrationScheme;
  isPrimary: boolean;
  // Inactive registrations stay on record but cannot be picked for a supplier's site enrollment
  isActive: boolean;
  // Its invoices must be registered in the tax authority's e-invoice system
  eInvoicingRequired: boolean;
}

export type PartyRegistrationsTableResponse = TableResponse<PartyTaxRegistrationRow>;

export type PartyTaxRegistrationSelectSource = 'id' | 'registrationNumber' | 'registrationType';

export type PartyTaxRegistrationSelectSort = 'primary' | 'number';

export interface PartyTaxRegistrationSelectFields {
  isPrimary: boolean;
  registrationType: string;
}
