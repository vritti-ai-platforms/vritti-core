import { QuantityField } from '@vritti/quantum-ui/QuantityField';
import type React from 'react';
import { createContext, useContext, useMemo } from 'react';
import type { PurchaseItemCandidateRow } from '@/schemas/purchases';

export interface CandidateQuantities {
  // A row's quantity: the one entered (null where cleared), else its suggested quantity
  quantityOf: (row: PurchaseItemCandidateRow) => number | null;
  // Why a selected row's quantity cannot be added: the server's reason after a refused add, else the page's own check
  issueOf: (row: PurchaseItemCandidateRow) => string | null;
  enter: (inventoryItemId: string, primaryQty: number | null) => void;
}

// The page's quantities, read by each Quantity cell — through context so the table's column definitions stay the same
// object while quantities change, and TanStack never remounts a cell (which would drop the unit picked in it)
export const CandidateQuantitiesContext = createContext<CandidateQuantities | null>(null);

// The table row a Quantity cell renders: the candidate and whether it is selected
interface CandidateRowRef {
  original: PurchaseItemCandidateRow;
  getIsSelected: () => boolean;
}

// A candidate's quantity, entered in any of its units; editable once the row is selected
export const CandidateQuantityCell: React.FC<{ row: CandidateRowRef }> = ({ row }) => {
  const quantities = useContext(CandidateQuantitiesContext);
  const item = row.original;
  const units = useMemo(() => item.units.map((unit) => ({ ...unit, id: unit.uomId })), [item.units]);
  if (!quantities) return null;
  const selected = row.getIsSelected();
  const issue = selected ? quantities.issueOf(item) : null;
  return (
    <QuantityField
      units={units}
      primaryUnitId={item.uomId}
      defaultUnitId={item.displayUomId}
      allowDecimal={item.uomAllowDecimal}
      cascade={item.cascadeUnits}
      compact
      value={quantities.quantityOf(item)}
      nullable
      placeholder="Qty"
      disabled={!selected}
      error={issue ?? undefined}
      onChange={(qty) => quantities.enter(item.id, qty ?? null)}
    />
  );
};
