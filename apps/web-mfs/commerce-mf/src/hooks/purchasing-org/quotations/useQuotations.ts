import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { QuotationCounts, QuotationDetail, QuotationsTableResponse } from '@/schemas/quotations';
import { getQuotation, getQuotationCounts, getQuotationsTable } from '@/services/purchasing-org/quotations.service';
import { PO_QUOTATION_COUNTS_KEY, PO_QUOTATION_KEY, PO_QUOTATIONS_TABLE_KEY } from './keys';

// Fetches the purchasing organization's quotations from every supplier; self-gates on the quotations view permission
export function useQuotationsTable() {
  const { available } = usePermission(PO_QUOTATIONS.view);
  return useQuery<QuotationsTableResponse, AxiosError>({
    queryKey: PO_QUOTATIONS_TABLE_KEY,
    queryFn: getQuotationsTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}

// Fetches a quotation with its lines, for its page
export function useQuotation(quotationId: string) {
  return useSuspenseQuery<QuotationDetail, AxiosError>({
    queryKey: PO_QUOTATION_KEY(quotationId),
    queryFn: () => getQuotation(quotationId),
  });
}

// Fetches how many lines a quotation has, one count per tab; under the quotation's key, so whatever refreshes the
// quotation refreshes them
export function useQuotationCounts(quotationId: string) {
  return useQuery<QuotationCounts, AxiosError>({
    queryKey: PO_QUOTATION_COUNTS_KEY(quotationId),
    queryFn: () => getQuotationCounts(quotationId),
  });
}
