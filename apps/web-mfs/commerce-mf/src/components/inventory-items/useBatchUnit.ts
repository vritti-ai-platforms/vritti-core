import { useMemo } from 'react';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';
import type { BatchUnit } from '@/schemas/batch-size';

// An item's unit whose size is measured on every batch: null when every size is fixed, undefined until it is known
export function useBatchUnit(inventoryItemId: string | undefined): BatchUnit | null | undefined {
  const { data } = useInventoryItemUnits(inventoryItemId);
  return useMemo(() => {
    if (!data) return undefined;
    const primary = data.units.find((unit) => unit.uomId === data.primaryUomId);
    if (!data.unitByBatch || !primary) return null;
    return { ...data.unitByBatch, primarySymbol: primary.symbol, primaryDecimals: primary.decimals };
  }, [data]);
}
