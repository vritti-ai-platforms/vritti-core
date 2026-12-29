import type { Address } from '@vritti/api-sdk/address';
import {
  type PurchaseConfirmation,
  type PurchaseInvoiceMatching,
  type PurchaseInvoicing,
  type PurchaseOrdering,
  type PurchaseWay,
  purchaseWayOf,
} from '@/db/schema';
import type {
  SupplierPurchasingOrgTerms,
  SupplierTermsContextRecord,
} from '../../repositories/supplier-terms.repository';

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
  // Null only when a site is supplied by one of its own company's, which it owes nothing
  paymentTermId: string | null;
  confirmation: PurchaseConfirmation;
  invoicing: PurchaseInvoicing;
  invoiceMatching: PurchaseInvoiceMatching;
  underDeliveryTolerancePct: number;
  overDeliveryTolerancePct: number;
  unlimitedOverDelivery: boolean;
  ordering: PurchaseOrdering;
  // How the supplier is bought from: those three controls, and whether it is one of our own sites
  purchaseWay: PurchaseWay;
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
  orderPersonId: string | null;
  orderContactName: string | null;
  orderEmailCommunicationId: string | null;
  orderEmail: string | null;
  orderPhoneCommunicationId: string | null;
  orderPhone: string | null;
  orderAddressId: string | null;
  orderAddress: Address | null;
  partyTaxRegistrationId: string | null;
  preferredBankAccountId: string | null;
  incoterms: string | null;
  incotermsPlace: string | null;
  minOrderValue: bigint | null;

  // The supplier's terms in force at a site: its purchasing org record's buying terms and whom and where it orders
  // through, its legal entity record's money data, and the site's own quarantine location and the supplier's
  // registration it bills from
  static from(
    context: SupplierTermsContextRecord,
    purchasingOrg: SupplierPurchasingOrgTerms,
  ): SupplierEffectiveTermsDto {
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
    dto.paymentTermId = SupplierEffectiveTermsDto.paymentTermOf(context, purchasingOrg);
    dto.confirmation = purchasingOrg.confirmation;
    dto.invoicing = purchasingOrg.invoicing;
    dto.invoiceMatching = purchasingOrg.invoiceMatching;
    dto.underDeliveryTolerancePct = purchasingOrg.underDeliveryTolerancePct;
    dto.overDeliveryTolerancePct = purchasingOrg.overDeliveryTolerancePct;
    dto.unlimitedOverDelivery = purchasingOrg.unlimitedOverDelivery;
    dto.ordering = purchasingOrg.ordering;
    dto.purchaseWay = purchaseWayOf({ ...purchasingOrg, supplyingSiteId: context.supplyingSiteId });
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
    dto.orderPersonId = purchasingOrg.orderPersonPartyId;
    dto.orderContactName = purchasingOrg.orderContactName;
    dto.orderEmailCommunicationId = purchasingOrg.orderEmailCommunicationId;
    dto.orderEmail = purchasingOrg.orderEmail;
    dto.orderPhoneCommunicationId = purchasingOrg.orderPhoneCommunicationId;
    dto.orderPhone = purchasingOrg.orderPhone;
    dto.orderAddressId = purchasingOrg.orderAddressId;
    dto.orderAddress = purchasingOrg.orderAddress;
    dto.partyTaxRegistrationId = context.partyTaxRegistrationId;
    dto.preferredBankAccountId = context.legalEntityBankAccountId;
    dto.incoterms = purchasingOrg.incoterms;
    dto.incotermsPlace = purchasingOrg.incotermsPlace;
    dto.minOrderValue = purchasingOrg.minOrderValue;
    return dto;
  }

  // The payment term orders carry: the supplier's own; from one of our own sites the receiving site's when it has one,
  // and none when both sites are the same company's
  private static paymentTermOf(
    context: SupplierTermsContextRecord,
    purchasingOrg: SupplierPurchasingOrgTerms,
  ): string | null {
    if (context.supplyingSiteId === null) return purchasingOrg.paymentTermId;
    if (context.supplyingLegalEntityId === context.legalEntityId) return null;
    return purchasingOrg.sitePaymentTermId === null ? purchasingOrg.paymentTermId : purchasingOrg.sitePaymentTermId;
  }
}
