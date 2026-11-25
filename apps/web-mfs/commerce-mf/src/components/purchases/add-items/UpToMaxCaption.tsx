import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { useMemo } from 'react';
import { addingQuantity } from '@/components/inventory-items/stock-level-bar/addingQuantity';
import { useCandidateQuantity } from '@/providers/purchases/CandidateQuantitiesProvider';
import type { CandidateRowRef } from './CandidateQuantityCell';

// How much more reaches the item's maximum once what is already on order arrives, under its quantity — a warning instead,
// with how far past it, once the row is picked with a quantity that overshoots it
export const UpToMaxCaption: React.FC<{ row: CandidateRowRef }> = ({ row }) => {
  const fmt = useFormatters();
  const item = row.original;
  const { quantity } = useCandidateQuantity(item);
  const selected = row.getIsSelected();
  const overMax = useMemo(
    () =>
      selected
        ? addingQuantity(item, quantity, {
            units: item.units,
            primaryUomId: item.uomId,
            displayUomId: item.displayUomId,
            cascadeUnits: item.cascadeUnits,
          })?.overMax
        : null,
    [selected, quantity, item],
  );

  if (item.upToMaxPrimaryQty === null) {
    return (
      <Typography variant="caption" intent="muted">
        No max stock set
      </Typography>
    );
  }
  if (overMax) {
    return (
      <Typography variant="caption" intent="warning">
        {`${fmt.quantity(overMax).primary} over max`}
      </Typography>
    );
  }
  if (item.upToMaxPrimaryQty <= 0) {
    return (
      <Typography variant="caption" intent="muted">
        Nothing needed to reach max
      </Typography>
    );
  }
  return (
    <Typography variant="caption" intent="muted">
      {`Up to max ${fmt.quantity(item.display.upToMax).primary}`}
    </Typography>
  );
};
