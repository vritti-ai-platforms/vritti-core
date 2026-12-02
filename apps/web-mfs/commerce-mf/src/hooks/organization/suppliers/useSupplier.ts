import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { CompanyContactRow } from '@/schemas/companies';
import type { SupplierCounts, SupplierDetail, SupplierItemCounts, SupplierItemDetail } from '@/schemas/suppliers';
import {
  getSupplier,
  getSupplierCounts,
  getSupplierItem,
  getSupplierItemCounts,
  getSupplierOrderContacts,
} from '@/services/organization/suppliers.service';
import {
  ORG_SUPPLIER_COUNTS_KEY,
  ORG_SUPPLIER_ITEM_KEY,
  ORG_SUPPLIER_KEY,
  ORG_SUPPLIER_ORDER_CONTACTS_KEY,
} from './keys';

// Fetches a supplier of the organization for its page
export function useSupplier(id: string) {
  return useSuspenseQuery<SupplierDetail, AxiosError>({
    queryKey: ORG_SUPPLIER_KEY(id),
    queryFn: () => getSupplier(id),
  });
}

// Fetches how many items, quotations and people a supplier has, one per tab; under the supplier's key, so whatever
// refreshes the supplier refreshes them
export function useSupplierCounts(id: string) {
  return useQuery<SupplierCounts, AxiosError>({
    queryKey: ORG_SUPPLIER_COUNTS_KEY(id),
    queryFn: () => getSupplierCounts(id),
  });
}

// Fetches the supplier company's contacts who take its orders, the primary one first
export function useSupplierOrderContacts(supplierId: string) {
  return useQuery<CompanyContactRow[], AxiosError>({
    queryKey: ORG_SUPPLIER_ORDER_CONTACTS_KEY(supplierId),
    queryFn: () => getSupplierOrderContacts(supplierId),
  });
}

// Fetches one of a supplier's items for its page
export function useSupplierItem(supplierId: string, itemId: string) {
  return useSuspenseQuery<SupplierItemDetail, AxiosError>({
    queryKey: ORG_SUPPLIER_ITEM_KEY(supplierId, itemId),
    queryFn: () => getSupplierItem(supplierId, itemId),
  });
}

// Fetches how many sites and prices a supplier item has; under the item's key, so whatever refreshes it refreshes them
export function useSupplierItemCounts(supplierId: string, itemId: string) {
  return useQuery<SupplierItemCounts, AxiosError>({
    queryKey: [...ORG_SUPPLIER_ITEM_KEY(supplierId, itemId), 'counts'],
    queryFn: () => getSupplierItemCounts(supplierId, itemId),
  });
}
