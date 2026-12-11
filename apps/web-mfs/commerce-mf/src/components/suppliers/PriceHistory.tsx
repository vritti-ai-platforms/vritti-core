import { useQueryClient } from '@tanstack/react-query';
import { ChartKey, useChart } from '@vritti/quantum-ui/Chart';
import { ContextBar, type ContextStateInstance } from '@vritti/quantum-ui/ContextBar';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DateRangeFilter } from '@vritti/quantum-ui/DateRangePicker';
import { filter } from '@vritti/quantum-ui/filter';
import { useFormatters, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { LineChart } from '@vritti/quantum-ui/LineChart';
import { CurrencyFilter } from '@vritti/quantum-ui/selects/currency';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import type { SupplierItemPriceHistory } from '@/schemas/suppliers';
import { SiteFilter } from '@/selectors/site';
import {
  defaultPriceRange,
  NO_PRICES_IN_RANGE,
  NO_SUPPLIER_ITEMS,
  selectSitePriceHistory,
} from '@/utils/supplierPrice';
import type { SupplierItemPricesBinding } from './bindings';
import { PriceKeyDetail } from './PriceKeyDetail';

export const MAX_CHARTED_SITES = 8;

interface PriceHistoryProps {
  prices: SupplierItemPricesBinding;
  supplierId: string;
  // The supplier item charted; nothing until one is picked
  itemId: string | undefined;
  currencyCode: CurrencyCode;
  siteId?: string;
  // The page's own item picker, first in the context bar
  itemFilter?: React.ReactNode;
}

// A supplier item's price history in one currency in the purchasing organization: a line per site with what it pays —
// the sites picked in the context bar (up to 8), else every site — with each one's price in force below
export const PriceHistory: React.FC<PriceHistoryProps> = ({
  prices,
  supplierId,
  itemId,
  currencyCode,
  siteId,
  itemFilter,
}) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const today = isoTodayDate(useWorkspaceTimeZone(siteId));
  const defaultRange = useMemo(() => defaultPriceRange(today), [today]);
  const historyQuery = prices.usePriceHistoryQuery(supplierId, itemId);

  const select = useCallback(
    (data: SupplierItemPriceHistory, context: ContextStateInstance) => selectSitePriceHistory(data, context, today),
    [today],
  );
  const chart = useChart({
    query: historyQuery,
    select,
    slug: prices.priceHistorySlug(supplierId),
    defaultContext: [
      filter('period').between(defaultRange.from, defaultRange.to),
      filter('currency').equals(currencyCode),
    ],
    onStatePush: () => queryClient.invalidateQueries({ queryKey: prices.priceHistoryKey(supplierId, itemId) }),
  });
  const currency = chart.view?.currency ?? currencyCode;
  const pickedSiteCount = chart.context.contextValues('sites').length;

  return (
    <div className="flex flex-col gap-4">
      <LineChart
        chart={chart}
        contextBar={
          <ContextBar state={chart.context} className="justify-end">
            {itemFilter}
            <SiteFilter
              name="sites"
              label="Sites"
              placeholder="All sites"
              mode="context"
              multiple
              maxSelected={MAX_CHARTED_SITES}
            />
            <CurrencyFilter name="currency" mode="context" clearable={false} selectFirst />
            <DateRangeFilter name="period" label="Period" mode="context" />
          </ContextBar>
        }
        xAxisKey="at"
        xAxisType="time"
        curve="stepAfter"
        dot
        dashAlternate
        showLegend={false}
        emptyState={itemId ? NO_PRICES_IN_RANGE : NO_SUPPLIER_ITEMS}
        footnote={
          pickedSiteCount >= MAX_CHARTED_SITES &&
          `You can compare up to ${MAX_CHARTED_SITES} sites at a time. Remove one to add another.`
        }
        valueFormatter={(value) => String(fmt.currency({ currency, value: String(value) }).primary)}
        xAxisFormatter={(value) => String(fmt.date(new Date(Number(value)).toISOString().slice(0, 10)).primary)}
      />
      <ChartKey
        chart={chart}
        title="Prices in Force"
        value={(line) => (line.current ? fmt.currency(line.current.unitPrice).primary : '—')}
        detail={(line) => <PriceKeyDetail price={line} />}
      />
    </div>
  );
};
