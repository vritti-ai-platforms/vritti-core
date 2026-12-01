import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
import type { SupplierPartyType } from './suppliers';

export const SupplierPaymentMethodValues = {
  BANK_TRANSFER: 'BANK_TRANSFER',
  CHEQUE: 'CHEQUE',
  CASH: 'CASH',
  UPI: 'UPI',
  CARD: 'CARD',
} as const;

export type SupplierPaymentMethod = (typeof SupplierPaymentMethodValues)[keyof typeof SupplierPaymentMethodValues];

export const SUPPLIER_PAYMENT_METHOD_LABELS: Record<SupplierPaymentMethod, string> = {
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
};

export const SUPPLIER_PAYMENT_METHOD_OPTIONS: { value: SupplierPaymentMethod; label: string }[] = Object.values(
  SupplierPaymentMethodValues,
).map((value) => ({ value, label: SUPPLIER_PAYMENT_METHOD_LABELS[value] }));

// A supplier extended to the session legal entity: the money side — terms for invoices without a PO, how it is paid,
// and its blocks here; the organization's blocks and active flag ride along
export interface SupplierLegalEntity {
  id: string;
  supplierId: string;
  supplierCode: string;
  partyId: string;
  partyName: string;
  partyType: SupplierPartyType;
  legalEntityId: string;
  defaultPaymentTermId: string;
  defaultPaymentTermName: string;
  defaultPaymentMethod: SupplierPaymentMethod | null;
  partyBankAccountId: string | null;
  bankAccountName: string | null;
  bankName: string | null;
  paymentBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
  supplierIsActive: boolean;
  supplierPurchasingBlocked: boolean;
  supplierPostingBlocked: boolean;
  // The purchasing organizations serving the legal entity that the supplier is extended to
  purchasingOrganizations: { id: string; name: string }[];
  createdAt: string;
  updatedAt: string;
}

export type SupplierLegalEntitiesTableResponse = TableResponse<SupplierLegalEntity>;

// A supplier's record in one legal entity as the organization reads it, named by its legal entity
export type OrgSupplierLegalEntity = Omit<SupplierLegalEntity, 'purchasingOrganizations'> & { legalEntityName: string };

export type OrgSupplierLegalEntitiesTableResponse = TableResponse<OrgSupplierLegalEntity>;

// What extending a supplier to the legal entity returns
export interface CreatedSupplierLegalEntity {
  id: string;
  supplierId: string;
}

export interface CreateSupplierLegalEntityPayload {
  supplierId: string;
  defaultPaymentTermId: string;
  defaultPaymentMethod: SupplierPaymentMethod | null;
  partyBankAccountId: string | null;
  paymentBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
}

export interface UpdateSupplierLegalEntityPayload {
  defaultPaymentTermId: string;
  defaultPaymentMethod: SupplierPaymentMethod | null;
  partyBankAccountId: string | null;
}

export interface UpdateSupplierLegalEntityVars {
  supplierId: string;
  data: UpdateSupplierLegalEntityPayload;
}

export interface SetSupplierLegalEntityActiveVars {
  supplierId: string;
  isActive: boolean;
}

export interface SetSupplierLegalEntityPaymentBlockedVars {
  supplierId: string;
  paymentBlocked: boolean;
}

export interface SetSupplierLegalEntityPostingBlockedVars {
  supplierId: string;
  postingBlocked: boolean;
}

// A supplier extended to a legal entity from the organization, which names the legal entity
export interface CreateOrgSupplierLegalEntityPayload extends Omit<CreateSupplierLegalEntityPayload, 'supplierId'> {
  legalEntityId: string;
}

export interface CreateOrgSupplierLegalEntityVars {
  supplierId: string;
  data: CreateOrgSupplierLegalEntityPayload;
}

const legalEntityFields = {
  defaultPaymentTermId: z.uuid('Default payment term is required'),
  defaultPaymentMethod: z.enum(SupplierPaymentMethodValues).optional(),
  partyBankAccountId: z.uuid().optional(),
};

export const updateSupplierLegalEntitySchema = z.object(legalEntityFields);

export const createSupplierLegalEntitySchema = z.object({
  supplierId: z.uuid('Supplier is required'),
  ...legalEntityFields,
  paymentBlocked: z.boolean(),
  postingBlocked: z.boolean(),
  isActive: z.boolean(),
});

export type UpdateSupplierLegalEntityFormData = z.infer<typeof updateSupplierLegalEntitySchema>;
export type CreateSupplierLegalEntityFormData = z.infer<typeof createSupplierLegalEntitySchema>;

export const createOrgSupplierLegalEntitySchema = z.object({
  legalEntityId: z.uuid('Legal entity is required'),
  ...legalEntityFields,
  paymentBlocked: z.boolean(),
  postingBlocked: z.boolean(),
  isActive: z.boolean(),
});

export type CreateOrgSupplierLegalEntityFormData = z.infer<typeof createOrgSupplierLegalEntitySchema>;

export type LegalEntitySelectSource = 'id' | 'name' | 'code';

export type LegalEntitySelectSort = 'name' | 'code';

// The legal entities select's modes, matching the server's: notExtendedForSupplier leaves out those a supplier is
// already extended to
export const LegalEntityPickerModeValues = {
  PLAIN: 'plain',
  NOT_EXTENDED_FOR_SUPPLIER: 'notExtendedForSupplier',
} as const;
