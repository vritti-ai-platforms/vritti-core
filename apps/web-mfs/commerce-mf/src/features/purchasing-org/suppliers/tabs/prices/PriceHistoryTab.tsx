import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type React from 'react';
import { useState } from 'react';
import { PriceHistory } from '@/components/suppliers/PriceHistory';
import { SupplierItemFilter } from '@/selectors/supplier-item';
import { pricesBinding } from '../../binding';

interface PriceHistoryTabProps {
  supplierId: string;
  currencyCode: CurrencyCode;
}

// One of the supplier's items' price history at a time, starting on the first; the item filter picks which
export const PriceHistoryTab: React.FC<PriceHistoryTabProps> = ({ supplierId, currencyCode }) => {
  const [itemId, setItemId] = useState<string>();

  return (
    <PriceHistory
      prices={pricesBinding}
      supplierId={supplierId}
      itemId={itemId}
      currencyCode={currencyCode}
      itemFilter={
        <SupplierItemFilter
          mode="context"
          label="Item"
          supplierId={supplierId}
          clearable={false}
          selectFirst
          value={itemId}
          onChange={(result) => setItemId(result ? String(result.value) : undefined)}
        />
      }
    />
  );
};
