import type { PartyType } from '@/db/schema';
import type { SupplierLeEnrollmentRow } from '../../repositories/supplier-le-enrollments.repository';

export class SupplierLeEnrollmentDto {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplyingSiteId: string | null;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  legalEntityId: string;
  defaultPaymentTermId: string;
  defaultPaymentTermName: string;
  preferredPaymentMethod: string | null;
  preferredBankAccountId: string | null;
  bankAccountName: string | null;
  bankName: string | null;
  paymentBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
  transferMarkupPercent: number;
  supplierIsActive: boolean;
  supplierPurchasingBlocked: boolean;
  supplierPostingBlocked: boolean;
  purchasingOrganizationIds: string[];
  createdAt: string;
  updatedAt: string;

  // Maps a supplier's LE record with its supplier, party, default term and pay-to account
  static from(row: SupplierLeEnrollmentRow): SupplierLeEnrollmentDto {
    const dto = new SupplierLeEnrollmentDto();
    dto.id = row.id;
    dto.supplierId = row.supplierId;
    dto.supplierCode = row.supplierCode;
    dto.supplyingSiteId = row.supplyingSiteId;
    dto.partyId = row.partyId;
    dto.partyName = row.partyName;
    dto.partyType = row.partyType;
    dto.legalEntityId = row.legalEntityId;
    dto.defaultPaymentTermId = row.defaultPaymentTermId;
    dto.defaultPaymentTermName = row.defaultPaymentTermName;
    dto.preferredPaymentMethod = row.preferredPaymentMethod;
    dto.preferredBankAccountId = row.preferredBankAccountId;
    dto.bankAccountName = row.bankAccountName;
    dto.bankName = row.bankName;
    dto.paymentBlocked = row.paymentBlocked;
    dto.postingBlocked = row.postingBlocked;
    dto.isActive = row.isActive;
    dto.transferMarkupPercent = Number(row.transferMarkupPercent);
    dto.supplierIsActive = row.supplierIsActive;
    dto.supplierPurchasingBlocked = row.supplierPurchasingBlocked;
    dto.supplierPostingBlocked = row.supplierPostingBlocked;
    dto.purchasingOrganizationIds = row.purchasingOrganizationIds;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
