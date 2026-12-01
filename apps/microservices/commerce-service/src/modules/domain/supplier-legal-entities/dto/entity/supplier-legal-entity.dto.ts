import type { PartyType, SupplierPaymentMethod } from '@/db/schema';
import type { SupplierLegalEntityRow } from '../../repositories/supplier-legal-entities.repository';

export class SupplierLegalEntityDto {
  id: string;
  supplierId: string;
  supplierCode: string;
  partyId: string;
  partyName: string;
  partyType: PartyType;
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
  purchasingOrganizationIds: string[];
  createdAt: string;
  updatedAt: string;

  // Maps a supplier's LE record with its supplier, party, default term and pay-to account
  static from(row: SupplierLegalEntityRow): SupplierLegalEntityDto {
    const dto = new SupplierLegalEntityDto();
    dto.id = row.id;
    dto.supplierId = row.supplierId;
    dto.supplierCode = row.supplierCode;
    dto.partyId = row.partyId;
    dto.partyName = row.partyName;
    dto.partyType = row.partyType;
    dto.legalEntityId = row.legalEntityId;
    dto.defaultPaymentTermId = row.defaultPaymentTermId;
    dto.defaultPaymentTermName = row.defaultPaymentTermName;
    dto.defaultPaymentMethod = row.defaultPaymentMethod;
    dto.partyBankAccountId = row.partyBankAccountId;
    dto.bankAccountName = row.bankAccountName;
    dto.bankName = row.bankName;
    dto.paymentBlocked = row.paymentBlocked;
    dto.postingBlocked = row.postingBlocked;
    dto.isActive = row.isActive;
    dto.supplierIsActive = row.supplierIsActive;
    dto.supplierPurchasingBlocked = row.supplierPurchasingBlocked;
    dto.supplierPostingBlocked = row.supplierPostingBlocked;
    dto.purchasingOrganizationIds = row.purchasingOrganizationIds;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
