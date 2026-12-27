import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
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
  // None for one of our own sites, whose invoices are never entered
  defaultPaymentTermId: string | null;
  defaultPaymentTermName: string | null;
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
  // Left out for one of our own sites
  defaultPaymentTermId?: string;
  preferredPaymentMethod: string | null;
  preferredBankAccountId: string | null;
  paymentBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
}

export interface UpdateSupplierLeEnrollmentPayload {
  // Left out for one of our own sites
  defaultPaymentTermId?: string;
  preferredPaymentMethod: string | null;
  preferredBankAccountId: string | null;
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

// Why a supplier that is one of our own sites takes no default payment term
export const OWN_SITE_PAYMENT_TERM_TIP = 'No invoice of our own sites is ever entered, so there is no term to set';

// A supplier's invoice and payment data; one of our own sites takes no default payment term
function legalEntityFields(fromOwnSite: boolean) {
  return {
    defaultPaymentTermId: fromOwnSite ? z.uuid().optional() : z.uuid('Default payment term is required'),
    preferredBankAccountId: z.uuid().optional(),
    preferredPaymentMethod: z.string().optional(),
  };
}

export function buildUpdateSupplierLeEnrollmentSchema(fromOwnSite: boolean) {
  return z.object(legalEntityFields(fromOwnSite));
}

export function buildCreateSupplierLeEnrollmentSchema(fromOwnSite: boolean) {
  return z.object({
    supplierId: z.uuid('Supplier is required'),
    ...legalEntityFields(fromOwnSite),
    paymentBlocked: z.boolean(),
    postingBlocked: z.boolean(),
    isActive: z.boolean(),
  });
}

export type UpdateSupplierLeEnrollmentFormData = z.infer<ReturnType<typeof buildUpdateSupplierLeEnrollmentSchema>>;
export type CreateSupplierLeEnrollmentFormData = z.infer<ReturnType<typeof buildCreateSupplierLeEnrollmentSchema>>;

export function buildCreateOrgSupplierLeEnrollmentSchema(fromOwnSite: boolean) {
  return z.object({
    legalEntityId: z.uuid('Legal entity is required'),
    ...legalEntityFields(fromOwnSite),
    paymentBlocked: z.boolean(),
    postingBlocked: z.boolean(),
    isActive: z.boolean(),
  });
}

export type CreateOrgSupplierLeEnrollmentFormData = z.infer<
  ReturnType<typeof buildCreateOrgSupplierLeEnrollmentSchema>
>;

export type LegalEntitySelectSource = 'id' | 'name' | 'code';

export type LegalEntitySelectSort = 'name' | 'code';

// The legal entities select's modes, matching the server's: notEnrolledForSupplier leaves out those a supplier is
// already enrolled in
export const LegalEntityPickerModeValues = {
  PLAIN: 'plain',
  NOT_ENROLLED_FOR_SUPPLIER: 'notEnrolledForSupplier',
} as const;
