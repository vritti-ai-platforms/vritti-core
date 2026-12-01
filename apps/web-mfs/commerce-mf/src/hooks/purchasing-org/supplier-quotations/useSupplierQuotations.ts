import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type {
  SupplierQuotationCounts,
  SupplierQuotationDetail,
  SupplierQuotationsTableResponse,
} from '@/schemas/supplier-quotations';
import {
  getSupplierQuotation,
  getSupplierQuotationCounts,
  getSupplierQuotationsTable,
} from '@/services/purchasing-org/supplier-quotations.service';
import { PO_SUPPLIER_QUOTATION_COUNTS_KEY, PO_SUPPLIER_QUOTATION_KEY, PO_SUPPLIER_QUOTATIONS_TABLE_KEY } from './keys';

// Fetches a supplier's quotations of the purchasing organization; self-gates on the quotations view permission
export function useSupplierQuotationsTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.quotations.view);
  return useQuery<SupplierQuotationsTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_QUOTATIONS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierQuotationsTable(supplierId),
    placeholderData: keepPreviousData,
    enabled: !!supplierId && available,
  });
}

// Fetches a quotation with its lines and postings, for its page
export function useSupplierQuotation(supplierId: string, quotationId: string) {
  return useSuspenseQuery<SupplierQuotationDetail, AxiosError>({
    queryKey: PO_SUPPLIER_QUOTATION_KEY(supplierId, quotationId),
    queryFn: () => getSupplierQuotation(supplierId, quotationId),
  });
}

// Fetches how many lines and postings a quotation has, one per tab; under the quotation's key, so whatever refreshes
// the quotation refreshes them
export function useSupplierQuotationCounts(supplierId: string, quotationId: string) {
  return useQuery<SupplierQuotationCounts, AxiosError>({
    queryKey: PO_SUPPLIER_QUOTATION_COUNTS_KEY(supplierId, quotationId),
    queryFn: () => getSupplierQuotationCounts(supplierId, quotationId),
  });
}
