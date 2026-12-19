import type { Address } from '@vritti/quantum-ui/address';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodAddressField } from '@vritti/quantum-ui/zod';
import {
  type PartyFunctionAssignment,
  type PartyFunctionOption,
  type PartyFunctionResponse,
  partyFunctionAssignmentSchema,
} from './party-functions';
import {
  type PartyRegistrationPayload,
  type PartyRegistrationsTableResponse,
  type PartyTaxRegistrationRow,
  partyRegistrationSchema,
} from './party-registrations';
import { countryCodeField } from './tax-jurisdictions';

export const ContactFunctionValues = {
  ACCOUNTS: 'ACCOUNTS',
  LOGISTICS: 'LOGISTICS',
  ESCALATION: 'ESCALATION',
} as const;

export type ContactFunction = (typeof ContactFunctionValues)[keyof typeof ContactFunctionValues];

const CONTACT_FUNCTIONS = Object.values(ContactFunctionValues);

export const CONTACT_FUNCTION_LABELS: Record<ContactFunction, string> = {
  ACCOUNTS: 'Accounts',
  LOGISTICS: 'Logistics',
  ESCALATION: 'Escalation',
};

export const CONTACT_FUNCTION_OPTIONS: PartyFunctionOption[] = CONTACT_FUNCTIONS.map((value) => ({
  value,
  label: CONTACT_FUNCTION_LABELS[value],
}));

export const createCompanySchema = z.object({
  displayName: z.string().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
  legalName: z.string({ error: 'Legal name is required' }).min(1, 'Legal name is required').max(255),
  email: z.string().email('Enter a valid email').max(255).optional().or(z.literal('')),
  phone: z.string().max(20).optional(),
  website: z.string().max(255).optional(),
  countryCode: countryCodeField,
  address: zodAddressField({ optional: true }),
});

export const updateCompanySchema = z.object({
  displayName: z.string().min(1, 'Name is required').max(255).optional(),
  legalName: z.string({ error: 'Legal name is required' }).min(1, 'Legal name is required').max(255),
  email: z.string().email('Enter a valid email').max(255).optional().or(z.literal('')),
  phone: z.string().max(20).nullable().optional(),
  website: z.string().max(255).nullable().optional(),
  countryCode: countryCodeField,
  address: zodAddressField({ optional: true }),
});

export const addCompanyContactSchema = z.object({
  personId: z.uuid('Person is required'),
  jobTitle: z.string().max(100).optional(),
  functions: z.array(partyFunctionAssignmentSchema),
});

export const updateCompanyContactSchema = z.object({
  jobTitle: z.string().max(100).optional(),
  functions: z.array(partyFunctionAssignmentSchema),
});

export const companyRegistrationSchema = partyRegistrationSchema;

export type CreateCompanyFormValues = z.input<typeof createCompanySchema>;
export type CreateCompanyFormData = z.output<typeof createCompanySchema>;
export type UpdateCompanyFormValues = z.input<typeof updateCompanySchema>;
export type UpdateCompanyFormData = z.output<typeof updateCompanySchema>;
export type AddCompanyContactFormData = z.infer<typeof addCompanyContactSchema>;
export type UpdateCompanyContactFormData = z.infer<typeof updateCompanyContactSchema>;

export interface CreateCompanyPayload {
  displayName: string;
  legalName: string;
  email?: string;
  phone?: string;
  website?: string;
  countryCode: string;
  address?: Address;
}

export interface UpdateCompanyPayload {
  displayName?: string;
  legalName?: string;
  email?: string;
  phone?: string | null;
  website?: string | null;
  countryCode?: string;
  address?: Address;
}

export interface AddCompanyContactPayload {
  childPartyId: string;
  jobTitle?: string | null;
  functions?: PartyFunctionAssignment[];
}

export interface UpdateCompanyContactPayload {
  jobTitle?: string | null;
  functions?: PartyFunctionAssignment[];
}
export type CompanyRegistrationPayload = PartyRegistrationPayload;

// How many rows each tab of a company's detail page lists
export interface CompanyCounts {
  addressCount: number;
  communicationCount: number;
  socialProfileCount: number;
  contactCount: number;
  registrationCount: number;
  licenseCount: number;
  bankAccountCount: number;
  identifierCount: number;
}

export interface CompanyData {
  id: string;
  displayName: string;
  legalName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  countryCode: string;
  isLegalEntity: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
  primaryAddress: { id: string; address: Address } | null;
}

export interface CompanyContactRow {
  id: string;
  childPartyId: string;
  childName: string | null;
  childEmail: string | null;
  childPhone: string | null;
  jobTitle: string | null;
  functions: PartyFunctionResponse[];
  orderingPurchasingOrgCount: number;
}

export type CompanyTaxRegistrationRow = PartyTaxRegistrationRow;

export type CompaniesTableResponse = TableResponse<CompanyData>;
export type CompanyContactsTableResponse = TableResponse<CompanyContactRow>;
export type CompanyRegistrationsTableResponse = PartyRegistrationsTableResponse;

export type CompanySelectSource = 'id' | 'displayName';

export type CompanySelectSort = 'displayName';

// The companies select's modes, matching the server's: notSupplier leaves out those that already have a supplier record,
// legalEntity lists the companies that are the organization's legal entities
export const CompanyPickerModeValues = {
  PLAIN: 'plain',
  NOT_SUPPLIER: 'notSupplier',
  LEGAL_ENTITY: 'legalEntity',
} as const;

// What a legalEntity-mode company option carries: the legal entity the company is
export interface LegalEntityCompanySelectFields {
  legalEntityId: string;
}

export type CompanyPickerMode = (typeof CompanyPickerModeValues)[keyof typeof CompanyPickerModeValues];
