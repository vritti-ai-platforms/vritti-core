import type React from 'react';
import { useMemo } from 'react';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import { addingQuantity } from '@/components/inventory-items/stock-level-bar/addingQuantity';
import { useCandidateQuantity } from '@/providers/purchases/CandidateQuantitiesProvider';
import type { CandidateRowRef } from './CandidateQuantityCell';

// A candidate's stock at the purchase's site as the stock tables show it, with — once its row is picked — the quantity
// being added drawn after what is already on order, and where the stock then lands
export const CandidateStockCell: React.FC<{ row: CandidateRowRef }> = ({ row }) => {
  const item = row.original;
  const { quantity } = useCandidateQuantity(item);
  const selected = row.getIsSelected();
  const adding = useMemo(
    () =>
      selected
        ? addingQuantity(item, quantity, {
            units: item.units,
            primaryUomId: item.uomId,
            displayUomId: item.displayUomId,
            cascadeUnits: item.cascadeUnits,
          })
        : undefined,
    [selected, quantity, item],
  );

  return <SiteStockCell stock={item} uomSymbol={item.uomSymbol} adding={adding} onOtherPurchases />;
};
