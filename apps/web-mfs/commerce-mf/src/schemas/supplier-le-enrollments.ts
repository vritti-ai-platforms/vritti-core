import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';
import type { SupplierPartyType, SupplyingSite } from './suppliers';

export interface SupplierLeEnrollment {
  id: string;
  supplierId: string;
  supplierCode: string;
  partyId: string;
  partyName: string;
  partyType: SupplierPartyType;
  supplyingSiteId: string | null;
  supplyingSite: SupplyingSite | null;
  legalEntityId: string;
  defaultPaymentTermId: string;
  defaultPaymentTermName: string;
  // Markup on cost, in percent, it sells at when it is one of our sites of another legal entity
  transferMarkupPercent: number;
  preferredPaymentMethod: string | null;
  preferredBankAccountId: string | null;
  bankAccountName: string | null;
  bankName: string | null;
  paymentBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
  supplierIsActive: boolean;
  supplierPurchasingBlocked: boolean;
  supplierPostingBlocked: boolean;
  // The purchasing organizations serving the legal entity that the supplier is enrolled in
  purchasingOrganizations: { id: string; name: string }[];
  createdAt: string;
  updatedAt: string;
}

export type SupplierLeEnrollmentsTableResponse = TableResponse<SupplierLeEnrollment>;

// A supplier's record in one legal entity as the organization reads it, named by its legal entity
export type OrgSupplierLeEnrollment = Omit<SupplierLeEnrollment, 'purchasingOrganizations'> & {
  legalEntityName: string;
};

export type OrgSupplierLeEnrollmentsTableResponse = TableResponse<OrgSupplierLeEnrollment>;

export interface CreatedSupplierLeEnrollment {
  id: string;
  supplierId: string;
}

export interface CreateSupplierLeEnrollmentPayload {
  supplierId: string;
  defaultPaymentTermId: string;
  preferredPaymentMethod: string | null;
  preferredBankAccountId: string | null;
  paymentBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
  // Only an internal supplier's enrollment takes it
  transferMarkupPercent?: number;
}

export interface UpdateSupplierLeEnrollmentPayload {
  defaultPaymentTermId: string;
  preferredPaymentMethod: string | null;
  preferredBankAccountId: string | null;
  // Only an internal supplier's enrollment takes it
  transferMarkupPercent?: number;
}

export interface UpdateSupplierLeEnrollmentVars {
  supplierId: string;
  data: UpdateSupplierLeEnrollmentPayload;
}

export interface SetSupplierLeEnrollmentActiveVars {
  supplierId: string;
  isActive: boolean;
}

export interface SetSupplierLeEnrollmentPaymentBlockedVars {
  supplierId: string;
  paymentBlocked: boolean;
}

export interface SetSupplierLeEnrollmentPostingBlockedVars {
  supplierId: string;
  postingBlocked: boolean;
}

export interface CreateOrgSupplierLeEnrollmentPayload extends Omit<CreateSupplierLeEnrollmentPayload, 'supplierId'> {
  legalEntityId: string;
}

export interface CreateOrgSupplierLeEnrollmentVars {
  supplierId: string;
  data: CreateOrgSupplierLeEnrollmentPayload;
}

export interface UpdateOrgSupplierLeEnrollmentVars {
  supplierId: string;
  legalEntityId: string;
  data: UpdateSupplierLeEnrollmentPayload;
}

export interface SetOrgSupplierLeEnrollmentActiveVars {
  supplierId: string;
  legalEntityId: string;
  isActive: boolean;
}

export interface SetOrgSupplierLeEnrollmentPostingBlockedVars {
  supplierId: string;
  legalEntityId: string;
  postingBlocked: boolean;
}

export interface SetOrgSupplierLeEnrollmentPaymentBlockedVars {
  supplierId: string;
  legalEntityId: string;
  paymentBlocked: boolean;
}

const legalEntityFields = {
  defaultPaymentTermId: z.uuid('Default payment term is required'),
  preferredBankAccountId: z.uuid().optional(),
  preferredPaymentMethod: z.string().optional(),
  // Shown only for an internal supplier
  transferMarkupPercent: zodNumericField({ min: 0, max: 999.99 })
    .refine((value) => new Decimal(value).decimalPlaces() <= 2, 'Up to 2 decimal places')
    .optional(),
};

export const updateSupplierLeEnrollmentSchema = z.object(legalEntityFields);

export const createSupplierLeEnrollmentSchema = z.object({
  supplierId: z.uuid('Supplier is required'),
  ...legalEntityFields,
  paymentBlocked: z.boolean(),
  postingBlocked: z.boolean(),
  isActive: z.boolean(),
});

export type UpdateSupplierLeEnrollmentFormData = z.infer<typeof updateSupplierLeEnrollmentSchema>;
export type CreateSupplierLeEnrollmentFormData = z.infer<typeof createSupplierLeEnrollmentSchema>;

export const createOrgSupplierLeEnrollmentSchema = z.object({
  legalEntityId: z.uuid('Legal entity is required'),
  ...legalEntityFields,
  paymentBlocked: z.boolean(),
  postingBlocked: z.boolean(),
  isActive: z.boolean(),
});

export type CreateOrgSupplierLeEnrollmentFormData = z.infer<typeof createOrgSupplierLeEnrollmentSchema>;

export type LegalEntitySelectSource = 'id' | 'name' | 'code';

export type LegalEntitySelectSort = 'name' | 'code';

// The legal entities select's modes, matching the server's: notEnrolledForSupplier leaves out those a supplier is
// already enrolled in
export const LegalEntityPickerModeValues = {
  PLAIN: 'plain',
  NOT_ENROLLED_FOR_SUPPLIER: 'notEnrolledForSupplier',
} as const;
