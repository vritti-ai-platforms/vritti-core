import { NumberHolderValues } from '@vritti/country-rules/identifiers';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
import { refineAddressParts } from './party-addresses';
import { checkIdentifierValue } from './party-identifiers';
import { countryCodeField } from './tax-jurisdictions';

export const createPersonSchema = z
  .object({
    firstName: z.string().min(1, 'First name is required').max(255, 'First name must be at most 255 characters'),
    lastName: z.string().max(255, 'Last name must be at most 255 characters').optional(),
    email: z.string().email('Enter a valid email').max(255).optional().or(z.literal('')),
    phone: z.string().max(20).optional(),
    countryCode: countryCodeField,
    identifierType: z.string().optional(),
    identifierValue: z.string().max(100).optional(),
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
    checkIdentifierValue(ctx, 'identifierValue', {
      countryCode: data.countryCode,
      holder: NumberHolderValues.PERSON,
      idType: data.identifierType,
      idValue: data.identifierValue,
    });
    // An address is optional here, but one that is entered is entered whole
    if (data.line1) refineAddressParts(data, data.addressCountryCode, ctx);
  });

export const updatePersonSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(255).optional(),
  lastName: z.string().max(255).nullable().optional(),
  email: z.string().email('Enter a valid email').max(255).optional().or(z.literal('')),
  phone: z.string().max(20).nullable().optional(),
  countryCode: countryCodeField,
});

export type CreatePersonFormData = z.infer<typeof createPersonSchema>;
export type UpdatePersonFormData = z.infer<typeof updatePersonSchema>;

// How many rows each tab of a person's detail page lists
export interface PersonCounts {
  addressCount: number;
  communicationCount: number;
  socialProfileCount: number;
  companyCount: number;
  registrationCount: number;
  licenseCount: number;
  bankAccountCount: number;
  wishlistCount: number;
  identifierCount: number;
}

export interface PersonData {
  id: string;
  firstName: string;
  lastName: string | null;
  displayName: string;
  countryCode: string;
  email: string | null;
  phone: string | null;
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

export type PeopleTableResponse = TableResponse<PersonData>;

export interface PersonCompanyRow {
  id: string;
  companyId: string;
  companyName: string;
  jobTitle: string | null;
  isActive: boolean;
}

export type PersonCompaniesTableResponse = TableResponse<PersonCompanyRow>;

export type PersonSelectSource = 'id' | 'displayName';

export type PersonSelectSort = 'displayName';

// The people select's modes, matching the server's: notSupplier leaves out those that already have a supplier record,
// contactOf lists a company's active contacts and notContactOf the people not yet linked to it
export const PersonPickerModeValues = {
  PLAIN: 'plain',
  NOT_SUPPLIER: 'notSupplier',
  CONTACT_OF: 'contactOf',
  NOT_CONTACT_OF: 'notContactOf',
} as const;

export type PersonPickerMode = (typeof PersonPickerModeValues)[keyof typeof PersonPickerModeValues];
