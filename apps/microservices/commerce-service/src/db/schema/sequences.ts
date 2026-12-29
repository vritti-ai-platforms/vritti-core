import { commerceSchema } from './commerce-schema';

export const purchaseNumberSeq = commerceSchema.sequence('purchase_number_seq');
export const purchaseOrderNumberSeq = commerceSchema.sequence('purchase_order_number_seq');
export const goodsReceiptNumberSeq = commerceSchema.sequence('goods_receipt_number_seq');
export const inboundDeliveryNumberSeq = commerceSchema.sequence('inbound_delivery_number_seq');
export const stockAdjustmentCodeSeq = commerceSchema.sequence('stock_adjustment_code_seq');
export const selfInvoiceNumberSeq = commerceSchema.sequence('self_invoice_number_seq');
export const importConsignmentNumberSeq = commerceSchema.sequence('import_consignment_number_seq');
export const orderNumberSeq = commerceSchema.sequence('order_number_seq');
export const outboundDeliveryNumberSeq = commerceSchema.sequence('outbound_delivery_number_seq');
