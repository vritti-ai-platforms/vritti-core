export const SUPPLIER_PAYMENT_METHODS = ['BANK_TRANSFER', 'CHEQUE', 'CASH', 'UPI', 'CARD'] as const;
export type SupplierPaymentMethod = (typeof SUPPLIER_PAYMENT_METHODS)[number];
