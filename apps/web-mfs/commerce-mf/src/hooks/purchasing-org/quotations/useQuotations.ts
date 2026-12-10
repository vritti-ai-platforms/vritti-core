import { keepPreviousData, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type {
  QuotationCounts,
  QuotationDetail,
  QuotationPostingChangesTableResponse,
  QuotationPostingOptions,
  QuotationsTableResponse,
} from '@/schemas/quotations';
import {
  getQuotation,
  getQuotationCounts,
  getQuotationPostingChangesTable,
  getQuotationPostingOptions,
  getQuotationsTable,
} from '@/services/purchasing-org/quotations.service';
import {
  PO_QUOTATION_COUNTS_KEY,
  PO_QUOTATION_KEY,
  PO_QUOTATION_POSTING_CHANGES_TABLE_KEY,
  PO_QUOTATION_POSTING_OPTIONS_KEY,
  PO_QUOTATIONS_TABLE_KEY,
} from './keys';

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

// Fetches whether a quotation can be posted for every site and for each site; under the quotation's key, so whatever
// refreshes the quotation refreshes it
export function useQuotationPostingOptions(quotationId: string, options?: { enabled?: boolean }) {
  return useQuery<QuotationPostingOptions, AxiosError>({
    queryKey: PO_QUOTATION_POSTING_OPTIONS_KEY(quotationId),
    queryFn: () => getQuotationPostingOptions(quotationId),
    enabled: options?.enabled ?? true,
  });
}

// Fetches what a quotation's posting wrote, created or changed; under the quotation's key, so posting or removing the
// posting refreshes it; self-gates on the quotations view permission
export function useQuotationPostingChangesTable(quotationId: string, options?: { enabled?: boolean }) {
  const { available } = usePermission(PO_QUOTATIONS.view);
  return useQuery<QuotationPostingChangesTableResponse, AxiosError>({
    queryKey: PO_QUOTATION_POSTING_CHANGES_TABLE_KEY(quotationId),
    queryFn: () => getQuotationPostingChangesTable(quotationId),
    placeholderData: keepPreviousData,
    enabled: available && (options?.enabled ?? true),
  });
}
