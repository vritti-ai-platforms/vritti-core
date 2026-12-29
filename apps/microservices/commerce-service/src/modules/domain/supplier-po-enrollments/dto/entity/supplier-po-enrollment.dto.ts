import type { Address } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type PartyType,
  type PurchaseConfirmation,
  type PurchaseFlowStep,
  type PurchaseInvoiceMatching,
  type PurchaseInvoicing,
  type PurchaseOrdering,
  purchaseFlowSteps,
  purchaseWayOf,
} from '@/db/schema';
import type { SupplierPoEnrollmentRecord } from '../../repositories/supplier-po-enrollments.repository';

export class SupplierPoEnrollmentDto {
  id: string;
  supplierId: string;
  purchasingOrganizationId: string;
  supplierCode: string;
  supplyingSiteId: string | null;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  isSupplierActive: boolean;
  supplierPurchasingBlocked: boolean;
  currencyCode: string;
  currencyCodes: string[];
  paymentTermId: string | null;
  paymentTermName: string | null;
  confirmation: PurchaseConfirmation;
  invoicing: PurchaseInvoicing;
  invoiceMatching: PurchaseInvoiceMatching;
  underDeliveryTolerancePct: number;
  overDeliveryTolerancePct: number;
  unlimitedOverDelivery: boolean;
  ordering: PurchaseOrdering;
  // The documents buying from the supplier goes through, in order
  flowSteps: PurchaseFlowStep[];
  approvalEnabled: boolean;
  approverUserIds: string[];
  approvalThreshold: CurrencyAmountDto;
  qualityCheckEnabled: boolean;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: CurrencyAmountDto;
  orderPersonId: string | null;
  orderContactLabel: string | null;
  orderContactName: string | null;
  orderEmailCommunicationId: string | null;
  orderEmail: string | null;
  orderPhoneCommunicationId: string | null;
  orderPhone: string | null;
  orderAddressId: string | null;
  orderAddress: Address | null;
  incoterms: string | null;
  incotermsPlace: string | null;
  minOrderValue: CurrencyAmountDto | null;
  purchasingBlocked: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;

  // Maps a supplier's purchasing org record with its names, amounts in the record's currency (no threshold reads as
  // zero, every PO); the gateway names the approvers
  static from(row: SupplierPoEnrollmentRecord): SupplierPoEnrollmentDto {
    const dto = new SupplierPoEnrollmentDto();
    dto.id = row.id;
    dto.supplierId = row.supplierId;
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.supplierCode = row.supplierCode;
    dto.supplyingSiteId = row.supplyingSiteId;
    dto.partyId = row.partyId;
    dto.partyName = row.partyName;
    dto.partyType = row.partyType;
    dto.isSupplierActive = row.isSupplierActive;
    dto.supplierPurchasingBlocked = row.supplierPurchasingBlocked;
    dto.currencyCode = row.currencyCode;
    dto.currencyCodes = row.currencyCodes;
    dto.paymentTermId = row.paymentTermId;
    dto.paymentTermName = row.paymentTermName;
    dto.confirmation = row.confirmation;
    dto.invoicing = row.invoicing;
    dto.invoiceMatching = row.invoiceMatching;
    dto.underDeliveryTolerancePct = row.underDeliveryTolerancePct;
    dto.overDeliveryTolerancePct = row.overDeliveryTolerancePct;
    dto.unlimitedOverDelivery = row.unlimitedOverDelivery;
    dto.ordering = row.ordering;
    dto.flowSteps = purchaseFlowSteps(purchaseWayOf(row));
    dto.approvalEnabled = row.approvalEnabled;
    dto.approverUserIds = row.approverUserIds;
    dto.approvalThreshold = CurrencyAmountDto.from(row.approvalThreshold ?? 0n, row.currencyCode);
    dto.qualityCheckEnabled = row.qualityCheckEnabled;
    dto.priceTolerancePct = row.priceTolerancePct;
    dto.estimatedPriceTolerancePct = row.estimatedPriceTolerancePct;
    dto.qtyTolerancePct = row.qtyTolerancePct;
    dto.amountTolerance = CurrencyAmountDto.from(row.amountTolerance, row.currencyCode);
    dto.orderPersonId = row.orderPersonPartyId;
    dto.orderContactLabel = row.orderContactLabel;
    dto.orderContactName = row.orderContactName;
    dto.orderEmailCommunicationId = row.orderEmailCommunicationId;
    dto.orderEmail = row.orderEmail;
    dto.orderPhoneCommunicationId = row.orderPhoneCommunicationId;
    dto.orderPhone = row.orderPhone;
    dto.orderAddressId = row.orderAddressId;
    dto.orderAddress = row.orderAddress;
    dto.incoterms = row.incoterms;
    dto.incotermsPlace = row.incotermsPlace;
    dto.minOrderValue = row.minOrderValue === null ? null : CurrencyAmountDto.from(row.minOrderValue, row.currencyCode);
    dto.purchasingBlocked = row.purchasingBlocked;
    dto.isActive = row.isActive;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
