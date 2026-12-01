import { PO_SUPPLIER_KEY } from '@/hooks/purchasing-org/suppliers/keys';

export const PO_SUPPLIER_QUOTATIONS_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'quotations'] as const;
export const PO_SUPPLIER_QUOTATIONS_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_QUOTATIONS_KEY(supplierId), 'table'] as const;
export const PO_SUPPLIER_QUOTATION_KEY = (supplierId: string, quotationId: string) =>
  [...PO_SUPPLIER_QUOTATIONS_KEY(supplierId), quotationId] as const;
export const PO_SUPPLIER_QUOTATION_COUNTS_KEY = (supplierId: string, quotationId: string) =>
  [...PO_SUPPLIER_QUOTATION_KEY(supplierId, quotationId), 'counts'] as const;
