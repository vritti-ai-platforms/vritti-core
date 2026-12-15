import { commerceSchema } from './commerce-schema';

export const purchaseNumberSeq = commerceSchema.sequence('purchase_number_seq');
export const purchaseOrderNumberSeq = commerceSchema.sequence('purchase_order_number_seq');
export const goodsReceiptNumberSeq = commerceSchema.sequence('goods_receipt_number_seq');
export const inboundDeliveryNumberSeq = commerceSchema.sequence('inbound_delivery_number_seq');
export const stockAdjustmentCodeSeq = commerceSchema.sequence('stock_adjustment_code_seq');
export const selfInvoiceNumberSeq = commerceSchema.sequence('self_invoice_number_seq');
export const orderNumberSeq = commerceSchema.sequence('order_number_seq');
export const stockTransferNumberSeq = commerceSchema.sequence('stock_transfer_number_seq');
export const stockTransferIssueNumberSeq = commerceSchema.sequence('stock_transfer_issue_number_seq');
export const stockTransferReceiptNumberSeq = commerceSchema.sequence('stock_transfer_receipt_number_seq');
