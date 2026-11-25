import { QuantityField } from '@vritti/quantum-ui/QuantityField';
import type React from 'react';
import { useMemo } from 'react';
import { useCandidateQuantities, useCandidateQuantity } from '@/providers/purchases/CandidateQuantitiesProvider';
import type { PurchaseItemCandidateRow } from '@/schemas/purchases';

// The table row a Quantity cell renders: the candidate and whether it is selected
export interface CandidateRowRef {
  original: PurchaseItemCandidateRow;
  getIsSelected: () => boolean;
}

// A candidate's quantity, entered in any of its units; editable once the row is selected. It reads its own quantity
// from the page's store, so typing in one row never re-renders the others
export const CandidateQuantityCell: React.FC<{ row: CandidateRowRef }> = ({ row }) => {
  const enter = useCandidateQuantities((state) => state.enter);
  const item = row.original;
  const { quantity, issue } = useCandidateQuantity(item);
  const units = useMemo(() => item.units.map((unit) => ({ ...unit, id: unit.uomId })), [item.units]);
  const selected = row.getIsSelected();
  return (
    <QuantityField
      units={units}
      primaryUnitId={item.uomId}
      defaultUnitId={item.displayUomId}
      allowDecimal={item.uomAllowDecimal}
      cascade={item.cascadeUnits}
      compact
      value={quantity}
      nullable
      placeholder="Qty"
      disabled={!selected}
      error={selected ? (issue ?? undefined) : undefined}
      onChange={(qty) => enter(item.id, qty ?? null)}
    />
  );
};
