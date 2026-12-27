import type { Address } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type ExchangeRatio,
  type PurchaseOrderBillingStatus,
  type PurchaseOrdering,
  type PurchaseOrderReceiptStatus,
  type PurchaseOrderStatus,
  type PurchaseRef,
} from '@/db/schema';
import type { PurchaseOrderRow } from '../../repositories/purchase-orders.repository';

export class PurchaseOrderDto {
  id: string;
  legalEntityId: string;
  siteId: string;
  purchasingOrganizationId: string | null;
  purchasingGroupId: string;
  supplierId: string;
  supplierName: string;
  supplierPartyId: string;
  // The site of ours the supplier is, which a confirmed PO places an order at; null for an outside supplier
  supplyingSiteId: string | null;
  // Whether a supplier invoice follows; never for a PO between sites of ours under one tax registration
  invoiceExpected: boolean;
  poNumber: string;
  status: PurchaseOrderStatus;
  receiptStatus: PurchaseOrderReceiptStatus;
  invoiceStatus: PurchaseOrderBillingStatus;
  paymentTermId: string | null;
  purchases: PurchaseRef[];
  currencyCode: string;
  exchangeRate: ExchangeRatio;
  // Whether its goods receipts take that rate; else each takes the rate on the day it arrives
  exchangeRateFixed: boolean;
  conversionRates: Record<string, ExchangeRatio>;
  orderDate: string;
  taxDate: string;
  latestExpectedDeliveryDate: string | null;
  notes: string | null;
  orderContactName: string | null;
  orderEmail: string | null;
  orderPhone: string | null;
  orderAddress: Address | null;
  totalAmount: CurrencyAmountDto;
  hasPostedGoodsReceipt: boolean;
  isCallersGroup: boolean;
  ordering: PurchaseOrdering;
  approvalEnabled: boolean;
  qualityCheckEnabled: boolean;
  sendRequestedBy: string | null;
  sendRequestedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;

  static from(row: PurchaseOrderRow): PurchaseOrderDto {
    const dto = new PurchaseOrderDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName ?? '';
    dto.supplierPartyId = row.supplierPartyId;
    dto.supplyingSiteId = row.supplyingSiteId;
    dto.invoiceExpected = row.invoiceExpected;
    dto.poNumber = row.poNumber;
    dto.status = row.status;
    dto.receiptStatus = row.receiptStatus;
    dto.invoiceStatus = row.invoiceStatus;
    dto.paymentTermId = row.paymentTermId;
    dto.purchases = row.purchases;
    dto.currencyCode = row.currencyCode;
    dto.exchangeRate = row.exchangeRate;
    dto.exchangeRateFixed = row.exchangeRateFixed;
    dto.conversionRates = row.conversionRates;
    dto.orderDate = row.orderDate;
    dto.taxDate = row.taxDate;
    dto.latestExpectedDeliveryDate = row.latestExpectedDeliveryDate;
    dto.notes = row.notes;
    dto.orderContactName = row.orderContactName;
    dto.orderEmail = row.orderEmail;
    dto.orderPhone = row.orderPhone;
    dto.orderAddress = row.orderAddress;
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    dto.hasPostedGoodsReceipt = row.hasPostedGoodsReceipt;
    dto.isCallersGroup = row.isCallersGroup;
    dto.ordering = row.ordering;
    dto.approvalEnabled = row.approvalEnabled;
    dto.qualityCheckEnabled = row.qualityCheckEnabled;
    dto.sendRequestedBy = row.sendRequestedBy;
    dto.sendRequestedAt = row.sendRequestedAt?.toISOString() ?? null;
    dto.approvedBy = row.approvedBy;
    dto.approvedAt = row.approvedAt?.toISOString() ?? null;
    dto.rejectionReason = row.rejectionReason;
    dto.rejectedBy = row.rejectedBy;
    dto.rejectedAt = row.rejectedAt?.toISOString() ?? null;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
