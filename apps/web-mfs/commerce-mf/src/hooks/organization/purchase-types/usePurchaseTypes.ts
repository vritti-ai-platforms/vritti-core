import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useCallback } from 'react';
import type { PurchaseType, PurchaseTypeOption } from '@/schemas/purchases';
import { getPurchaseTypes } from '@/services/organization/purchase-types.service';
import { PURCHASE_TYPES_KEY } from './keys';

// Fetches the purchase types once per session, since they only change with a release, with a lookup by type that stays
// the same until they load
export function usePurchaseTypes() {
  const query = useQuery<PurchaseTypeOption[], AxiosError>({
    queryKey: PURCHASE_TYPES_KEY,
    queryFn: getPurchaseTypes,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const { data } = query;
  const typeOf = useCallback(
    (type: PurchaseType | null | undefined) => data?.find((option) => option.value === type),
    [data],
  );
  return { ...query, typeOf };
}
