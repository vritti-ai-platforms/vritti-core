import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  PurchaseOrderInvoiceStatus,
  PurchaseOrderReceiptStatus,
  PurchaseOrderStatus,
  PurchaseRef,
  PurchaseType,
} from '@/db/schema';
import type { PurchaseOrderRow } from '../../repositories/purchase-orders.repository';

export const PurchaseTypeLabels: Record<PurchaseType, string> = {
  DIRECT_PURCHASE: 'Direct Purchase',
  DIRECT_RECEIPT: 'Receive, Invoice Later',
  ORDER_INVOICE_WITH_GOODS: 'Order, Invoice with Goods',
  STANDARD: 'Order, Receive, Invoice',
  ANNOUNCED: 'Order with Inbound Delivery',
  PREPAID: 'Order, Invoice, Receive',
  SELF_INVOICING: 'Order, Receive, Self-Invoice',
};

export class PurchaseOrderDto {
  id: string;
  legalEntityId: string;
  siteId: string;
  supplierId: string;
  supplierName: string;
  poNumber: string;
  status: PurchaseOrderStatus;
  receiptStatus: PurchaseOrderReceiptStatus;
  invoiceStatus: PurchaseOrderInvoiceStatus;
  paymentTermId: string;
  purchases: PurchaseRef[];
  currencyCode: string;
  exchangeRate: number;
  conversionRates: Record<string, string>;
  orderDate: string;
  taxDate: string;
  latestExpectedDeliveryDate: string | null;
  notes: string | null;
  totalAmount: CurrencyAmountDto;
  hasPostedGoodsReceipt: boolean;
  purchaseType: PurchaseType;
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
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName ?? '';
    dto.poNumber = row.poNumber;
    dto.status = row.status;
    dto.receiptStatus = row.receiptStatus;
    dto.invoiceStatus = row.invoiceStatus;
    dto.paymentTermId = row.paymentTermId;
    dto.purchases = row.purchases;
    dto.currencyCode = row.currencyCode;
    dto.exchangeRate = row.exchangeRate;
    dto.conversionRates = row.conversionRates;
    dto.orderDate = row.orderDate;
    dto.taxDate = row.taxDate;
    dto.latestExpectedDeliveryDate = row.latestExpectedDeliveryDate;
    dto.notes = row.notes;
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    dto.hasPostedGoodsReceipt = row.hasPostedGoodsReceipt;
    dto.purchaseType = row.purchaseType;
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
