import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
import { refineAddressParts } from './party-addresses';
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

export { REGISTRATION_TYPE_LABELS, REGISTRATION_TYPE_OPTIONS, type RegistrationType } from './party-registrations';

const CONTACT_FUNCTIONS = ['ORDER', 'ACCOUNTS', 'LOGISTICS', 'ESCALATION'] as const;

export type ContactFunction = (typeof CONTACT_FUNCTIONS)[number];

export const CONTACT_FUNCTION_LABELS: Record<ContactFunction, string> = {
  ORDER: 'Order',
  ACCOUNTS: 'Accounts',
  LOGISTICS: 'Logistics',
  ESCALATION: 'Escalation',
};

export const CONTACT_FUNCTION_OPTIONS: PartyFunctionOption[] = CONTACT_FUNCTIONS.map((value) => ({
  value,
  label: CONTACT_FUNCTION_LABELS[value],
}));

export const createCompanySchema = z
  .object({
    displayName: z.string().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
    legalName: z.string().max(255).optional(),
    email: z.string().email('Enter a valid email').max(255).optional().or(z.literal('')),
    phone: z.string().max(20).optional(),
    website: z.string().max(255).optional(),
    countryCode: countryCodeField.nullish(),
    jurisdictionId: z.uuid('Select a valid state').nullish(),
    isActive: z.boolean(),
    line1: z.string().max(255).optional(),
    line2: z.string().optional(),
    city: z.string().optional(),
    region: z.string().optional(),
    postalCode: z.string().max(20).optional(),
    addressCountryCode: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.line1 && !data.addressCountryCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['addressCountryCode'],
        message: 'Country is required when an address is entered',
      });
    }
    // An address is optional here, but one that is entered is entered whole
    if (data.line1) refineAddressParts(data, data.addressCountryCode, ctx);
  });

export const updateCompanySchema = z
  .object({
    displayName: z.string().min(1, 'Name is required').max(255).optional(),
    legalName: z.string().max(255).nullable().optional(),
    email: z.string().email('Enter a valid email').max(255).optional().or(z.literal('')),
    phone: z.string().max(20).nullable().optional(),
    website: z.string().max(255).nullable().optional(),
    countryCode: countryCodeField.nullish(),
    jurisdictionId: z.uuid('Select a valid state').nullish(),
    isActive: z.boolean().optional(),
    line1: z.string().max(255).optional(),
    line2: z.string().optional(),
    city: z.string().optional(),
    region: z.string().optional(),
    postalCode: z.string().max(20).optional(),
    addressCountryCode: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.line1 && !data.addressCountryCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['addressCountryCode'],
        message: 'Country is required when an address is entered',
      });
    }
    // An address is optional here, but one that is entered is entered whole
    if (data.line1) refineAddressParts(data, data.addressCountryCode, ctx);
  });

export const addCompanyPersonSchema = z.object({
  personId: z.uuid('Person is required'),
  jobTitle: z.string().max(100).optional(),
  functions: z.array(partyFunctionAssignmentSchema),
});

export const updateCompanyPersonSchema = z.object({
  jobTitle: z.string().max(100).optional(),
  functions: z.array(partyFunctionAssignmentSchema),
});

export const companyRegistrationSchema = partyRegistrationSchema;

export type CreateCompanyFormData = z.infer<typeof createCompanySchema>;
export type UpdateCompanyFormData = z.infer<typeof updateCompanySchema>;
export type AddCompanyPersonFormData = z.infer<typeof addCompanyPersonSchema>;
export type UpdateCompanyPersonFormData = z.infer<typeof updateCompanyPersonSchema>;

export interface CompanyAddressInput {
  line1: string;
  line2?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  countryCode: string;
}

export interface CreateCompanyPayload {
  displayName: string;
  legalName?: string;
  email?: string;
  phone?: string;
  website?: string;
  countryCode?: string | null;
  jurisdictionId?: string | null;
  isActive: boolean;
  address?: CompanyAddressInput;
}

export interface UpdateCompanyPayload {
  displayName?: string;
  legalName?: string | null;
  email?: string;
  phone?: string | null;
  website?: string | null;
  countryCode?: string | null;
  jurisdictionId?: string | null;
  isActive?: boolean;
  address?: CompanyAddressInput;
}

export interface AddCompanyPersonPayload {
  childPartyId: string;
  jobTitle?: string | null;
  functions?: PartyFunctionAssignment[];
}

export interface UpdateCompanyPersonPayload {
  jobTitle?: string | null;
  functions?: PartyFunctionAssignment[];
}
export type CompanyRegistrationPayload = PartyRegistrationPayload;

// How many rows each tab of a company's detail page lists
export interface CompanyCounts {
  addressCount: number;
  communicationCount: number;
  socialProfileCount: number;
  personCount: number;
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
  countryCode: string | null;
  jurisdictionId: string | null;
  jurisdictionName: string | null;
  isActive: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
  primaryAddress: {
    id: string;
    line1: string;
    line2: string | null;
    city: string | null;
    region: string | null;
    postalCode: string | null;
    countryCode: string;
  } | null;
}

export interface CompanyPersonRow {
  id: string;
  childPartyId: string;
  childName: string | null;
  childEmail: string | null;
  childPhone: string | null;
  jobTitle: string | null;
  functions: PartyFunctionResponse[];
}

export type CompanyTaxRegistrationRow = PartyTaxRegistrationRow;

export type CompaniesTableResponse = TableResponse<CompanyData>;
export type CompanyPeopleTableResponse = TableResponse<CompanyPersonRow>;
export type CompanyRegistrationsTableResponse = PartyRegistrationsTableResponse;

export type CompanySelectSource = 'id' | 'displayName';

export type CompanySelectSort = 'displayName';

// The companies select's modes, matching the server's: notSupplier leaves out those that already have a supplier record
export const CompanyPickerModeValues = {
  PLAIN: 'plain',
  NOT_SUPPLIER: 'notSupplier',
} as const;

export type CompanyPickerMode = (typeof CompanyPickerModeValues)[keyof typeof CompanyPickerModeValues];

export type PartyContactSelectSource = 'id' | 'displayName' | 'jobTitle';

export type PartyContactSelectSort = 'primary' | 'displayName';

export interface PartyContactSelectFields {
  isPrimary: boolean;
}
