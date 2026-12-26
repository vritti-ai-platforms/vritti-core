import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';

export const CustomerTaxLiabilityValues = { LIABLE: 'LIABLE', EXEMPT: 'EXEMPT' } as const;
export type CustomerTaxLiability = (typeof CustomerTaxLiabilityValues)[keyof typeof CustomerTaxLiabilityValues];

export const CUSTOMER_TAX_LIABILITY_LABEL: Record<CustomerTaxLiability, string> = {
  LIABLE: 'Taxed',
  EXEMPT: 'Tax exempt',
};
export const customerTaxLiabilityOptions = [
  { value: CustomerTaxLiabilityValues.LIABLE, label: CUSTOMER_TAX_LIABILITY_LABEL.LIABLE },
  { value: CustomerTaxLiabilityValues.EXEMPT, label: CUSTOMER_TAX_LIABILITY_LABEL.EXEMPT },
];

export const CustomerPartyTypeValues = { COMPANY: 'COMPANY', PERSON: 'PERSON' } as const;
export type CustomerPartyType = (typeof CustomerPartyTypeValues)[keyof typeof CustomerPartyTypeValues];

export const CUSTOMER_PARTY_TYPE_LABEL: Record<CustomerPartyType, string> = { COMPANY: 'Company', PERSON: 'Person' };
export const customerPartyTypeOptions = [
  { value: CustomerPartyTypeValues.COMPANY, label: CUSTOMER_PARTY_TYPE_LABEL.COMPANY },
  { value: CustomerPartyTypeValues.PERSON, label: CUSTOMER_PARTY_TYPE_LABEL.PERSON },
];

// A person or company a sales organization sells to through one channel, with the terms it sells to them on
export interface CustomerData {
  id: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  distributionChannelName: string;
  partyId: string;
  partyName: string;
  partyType: CustomerPartyType;
  paymentTermId: string | null;
  paymentTermName: string | null;
  taxLiability: CustomerTaxLiability;
  isBlocked: boolean;
  blockReason: string | null;
  createdAt: string;
  updatedAt: string;
}
export type CustomersTableResponse = TableResponse<CustomerData>;

export interface CustomerCreated {
  id: string;
}

const termsFields = {
  paymentTermId: z.uuid().optional(),
  taxLiability: z.enum(CustomerTaxLiabilityValues, { error: 'Tax is required' }),
};

export const createCustomerSchema = z.object({
  distributionChannelId: z.uuid('Channel is required'),
  partyType: z.enum(CustomerPartyTypeValues),
  partyId: z.uuid('Customer is required'),
  ...termsFields,
});
export const updateCustomerSchema = z.object(termsFields);
export const blockCustomerSchema = z.object({
  blockReason: z.string({ error: 'Reason is required' }).trim().min(1, 'Reason is required').max(500),
});

export type CreateCustomerFormData = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerFormData = z.infer<typeof updateCustomerSchema>;
export type BlockCustomerFormData = z.infer<typeof blockCustomerSchema>;

export interface CreateCustomerPayload {
  distributionChannelId: string;
  partyId: string;
  paymentTermId?: string;
  taxLiability: CustomerTaxLiability;
}

export interface SetCustomerBlockedPayload {
  id: string;
  isBlocked: boolean;
  blockReason?: string;
}
