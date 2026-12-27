import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { ValuationRun } from '@/schemas/stock-valuation';
import { getValuationRun } from '@/services/legal-entity/stock-valuation.service';
import { valuationRunKey } from './keys';

// Fetches one valuation run; suspends until data is available
export function useValuationRun(id: string) {
  return useSuspenseQuery<ValuationRun, AxiosError>({
    queryKey: valuationRunKey(id),
    queryFn: () => getValuationRun(id),
  });
}
