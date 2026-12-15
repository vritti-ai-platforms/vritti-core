import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { PurchaseTypeOption } from '@/schemas/purchases';
import { getOfferedPurchaseTypes } from '@/services/organization/purchase-types.service';
import { OFFERED_PURCHASE_TYPES_KEY } from './keys';

// Fetches once per session the purchase types a supplier of the kind may be set to, since they only change with a
// release
export function useOfferedPurchaseTypes(internalSupplier: boolean) {
  return useQuery<PurchaseTypeOption[], AxiosError>({
    queryKey: OFFERED_PURCHASE_TYPES_KEY(internalSupplier),
    queryFn: () => getOfferedPurchaseTypes(internalSupplier),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
