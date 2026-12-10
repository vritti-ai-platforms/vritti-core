import type { PurchaseType, SupplierPoEnrollment } from '@/db/schema';
import type { SupplierTermsContextRecord } from '../../repositories/supplier-terms.repository';

export class SupplierEffectiveTermsDto {
  supplierId: string;
  siteId: string;
  supplierPoEnrollmentId: string;
  purchasingOrganizationId: string;
  legalEntityId: string | null;
  hasLegalEntityRecord: boolean;
  isActive: boolean;
  isSupplierActive: boolean;
  purchasingBlocked: boolean;
  postingBlocked: boolean;
  paymentBlocked: boolean;
  currencyCode: string;
  currencyCodes: string[];
  paymentTermId: string;
  purchaseType: PurchaseType;
  approvalEnabled: boolean;
  approverUserIds: string[];
  approvalThreshold: bigint | null;
  approvalCurrencyCode: string;
  qualityCheckEnabled: boolean;
  quarantineLocationId: string | null;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: bigint;
  orderRelationshipId: string | null;
  orderEmailCommunicationId: string | null;
  orderPhoneCommunicationId: string | null;
  partyTaxRegistrationId: string | null;
  preferredBankAccountId: string | null;
  incoterms: string | null;
  incotermsPlace: string | null;
  minOrderValue: bigint | null;
  confirmationRequired: boolean;

  // The supplier's terms in force at a site: its purchasing org record's buying terms, its legal entity record's money
  // data, and the site's own quarantine location and the supplier's registration it bills from
  static from(context: SupplierTermsContextRecord, purchasingOrg: SupplierPoEnrollment): SupplierEffectiveTermsDto {
    const dto = new SupplierEffectiveTermsDto();
    dto.supplierId = context.supplierId;
    dto.siteId = context.siteId;
    dto.supplierPoEnrollmentId = purchasingOrg.id;
    dto.purchasingOrganizationId = purchasingOrg.purchasingOrganizationId;
    dto.legalEntityId = context.legalEntityId;
    dto.hasLegalEntityRecord = context.legalEntityRecordActive === true;
    dto.isActive = purchasingOrg.isActive;
    dto.isSupplierActive = context.isActive;
    dto.purchasingBlocked = context.purchasingBlocked || purchasingOrg.purchasingBlocked;
    dto.postingBlocked = context.postingBlocked || context.legalEntityPostingBlocked === true;
    dto.paymentBlocked = context.legalEntityPaymentBlocked === true;
    dto.currencyCode = purchasingOrg.currencyCode;
    dto.currencyCodes = purchasingOrg.currencyCodes;
    dto.paymentTermId = purchasingOrg.paymentTermId;
    dto.purchaseType = purchasingOrg.purchaseType;
    dto.approvalEnabled = purchasingOrg.approvalEnabled;
    dto.approverUserIds = purchasingOrg.approverUserIds;
    dto.approvalThreshold = purchasingOrg.approvalThreshold;
    dto.approvalCurrencyCode = purchasingOrg.currencyCode;
    dto.qualityCheckEnabled = purchasingOrg.qualityCheckEnabled;
    dto.quarantineLocationId = context.quarantineLocationId;
    dto.priceTolerancePct = purchasingOrg.priceTolerancePct;
    dto.estimatedPriceTolerancePct = purchasingOrg.estimatedPriceTolerancePct;
    dto.qtyTolerancePct = purchasingOrg.qtyTolerancePct;
    dto.amountTolerance = purchasingOrg.amountTolerance;
    dto.orderRelationshipId = purchasingOrg.orderRelationshipId;
    dto.orderEmailCommunicationId = purchasingOrg.orderEmailCommunicationId;
    dto.orderPhoneCommunicationId = purchasingOrg.orderPhoneCommunicationId;
    dto.partyTaxRegistrationId = context.partyTaxRegistrationId;
    dto.preferredBankAccountId = context.legalEntityBankAccountId;
    dto.incoterms = purchasingOrg.incoterms;
    dto.incotermsPlace = purchasingOrg.incotermsPlace;
    dto.minOrderValue = purchasingOrg.minOrderValue;
    dto.confirmationRequired = purchasingOrg.confirmationRequired;
    return dto;
  }
}
