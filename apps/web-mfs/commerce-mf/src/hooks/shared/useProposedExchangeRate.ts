import { useQueries, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { EXCHANGE_RATES_KEY } from '@/hooks/organization/exchange-rates/keys';
import { type ExchangeRatioQuery, getExchangeRatio } from '@/services/organization/exchange-rates.service';
import { type ExchangeRatio, rateOfRatio } from '@/utils/exchangeRatio';

// The kind of document a rate is looked up for, which picks the rate type it converts at
export const ExchangeRateUsageValues = {
  PURCHASING: 'PURCHASING',
  SALES: 'SALES',
  INVOICE: 'INVOICE',
  CUSTOMS: 'CUSTOMS',
} as const;
export type ExchangeRateUsage = ExchangeRatioQuery['usage'];

interface ProposedRateOf {
  from: string | undefined;
  to: string | undefined;
}

function lookup(usage: ExchangeRateUsage, { from, to }: ProposedRateOf, onDate: string | undefined) {
  const day = onDate ? onDate.slice(0, 10) : undefined;
  const asked = !!from && !!to && from !== to && !!day;
  return {
    queryKey: [...EXCHANGE_RATES_KEY, 'ratio', usage, from, to, day] as const,
    queryFn: () =>
      getExchangeRatio({ usage, fromCurrencyCode: String(from), toCurrencyCode: String(to), onDate: String(day) }),
    enabled: asked,
    staleTime: 60_000,
  };
}

// What one unit of a currency is worth in another on a day by the organization's exchange rates, for a form's rate
// field to start from; nothing while it is loading, not asked, or no rate is kept
export function useProposedExchangeRate(
  usage: ExchangeRateUsage,
  pair: ProposedRateOf,
  onDate: string | undefined,
): number | undefined {
  const { data } = useQuery<{ ratio: ExchangeRatio | null }, AxiosError>(lookup(usage, pair, onDate));
  return data?.ratio ? rateOfRatio(data.ratio) : undefined;
}

// The same for several pairs of currencies at once, in their order
export function useProposedExchangeRates(
  usage: ExchangeRateUsage,
  pairs: ProposedRateOf[],
  onDate: string | undefined,
): (number | undefined)[] {
  return useQueries({
    queries: pairs.map((pair) => lookup(usage, pair, onDate)),
    combine: (results) => results.map((result) => (result.data?.ratio ? rateOfRatio(result.data.ratio) : undefined)),
  });
}
