import { type QuantityUnit, toDisplayQuantity } from '@vritti/quantum-ui/QuantityField';
import type React from 'react';
import { useMemo } from 'react';
import { type Control, type FieldValues, useWatch } from 'react-hook-form';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';
import type { InventoryItemUnitsData } from '@/schemas/inventory-item-uom-conversions';
import type { SiteStockDisplay } from '@/schemas/inventory-items';
import type { ReplenishmentFormValues, ReplenishmentMethod } from '@/schemas/site-items';
import { StockLevelBar } from './stock-level-bar/StockLevelBar';

interface StockLevelsPreviewProps {
  // Stock on hand at the site, in the primary unit; 0 while it isn't known (an item still to be picked)
  onHand: number;
  replenishment: ReplenishmentMethod | null;
  safetyStock: number | null;
  reorderPoint: number | null;
  maxStock: number | null;
  uomSymbol: string;
  // The stock on hand and levels in the item's display unit, once the item's units have loaded
  display?: SiteStockDisplay;
}

// The levels being typed into a form against the item's stock on hand, drawn on the same gauge the stock tables show,
// with the levels the form still needs faded on its ruler
const StockLevelsPreview: React.FC<StockLevelsPreviewProps> = (props) => (
  <div className="rounded-lg border bg-muted/30 px-4 pt-3 pb-2">
    <StockLevelBar {...props} preview />
  </div>
);

interface StockLevelsFormPreviewProps<TForm extends ReplenishmentFormValues, TData extends FieldValues> {
  // The surrounding form's control; read directly, since the form context comes from quantum-ui's own react-hook-form
  control: Control<TForm, unknown, TData>;
  // The item whose units label the levels; until it is picked and its units load, they read in the primary unit
  inventoryItemId: string | undefined;
  onHand: number;
  uomSymbol: string;
}

type PreviewQuantities = Record<'onHand' | 'safetyStock' | 'reorderPoint' | 'maxStock', number | null>;

// The stock on hand and the levels being typed in the item's display unit, read the way the server reads saved ones
function previewDisplay(data: InventoryItemUnitsData, quantities: PreviewQuantities): SiteStockDisplay {
  const units: QuantityUnit[] = data.units.map((unit) => ({ ...unit, id: unit.uomId }));
  const inDisplay = (qty: number | null) =>
    qty === null ? null : toDisplayQuantity(qty, units, data.primaryUomId, data.displayUomId, data.cascadeUnits);
  const gap = (level: number | null) =>
    level === null || quantities.onHand === null ? null : inDisplay(Math.abs(quantities.onHand - level));
  return {
    onHand: inDisplay(quantities.onHand),
    safetyStock: inDisplay(quantities.safetyStock),
    reorderPoint: inDisplay(quantities.reorderPoint),
    maxStock: inDisplay(quantities.maxStock),
    safetyStockGap: gap(quantities.safetyStock),
    reorderPointGap: gap(quantities.reorderPoint),
    maxStockGap: gap(quantities.maxStock),
    locations: [],
    inTransit: null,
    onPo: null,
    requested: null,
    incomingTransfer: null,
    onOrder: null,
    committed: null,
    withOrders: null,
    upToMax: null,
  };
}

// The replenishment being filled into a form, previewed against the stock on hand in the item's display unit
export const StockLevelsFormPreview = <TForm extends ReplenishmentFormValues, TData extends FieldValues>({
  control,
  inventoryItemId,
  onHand,
  uomSymbol,
}: StockLevelsFormPreviewProps<TForm, TData>) => {
  const [replenishment, safetyLevel, reorderLevel, maxLevel] = useWatch({
    // Every form here extends the replenishment fields, and only those are read; Control itself is invariant
    control: control as unknown as Control<ReplenishmentFormValues>,
    name: ['replenishment', 'safetyStock', 'reorderPoint', 'maxStock'],
  });
  // A level not entered yet, left out or cleared, is drawn as none
  const safetyStock = safetyLevel ?? null;
  const reorderPoint = reorderLevel ?? null;
  const maxStock = maxLevel ?? null;
  const { data } = useInventoryItemUnits(inventoryItemId);
  const display = useMemo(
    () => (data ? previewDisplay(data, { onHand, safetyStock, reorderPoint, maxStock }) : undefined),
    [data, onHand, safetyStock, reorderPoint, maxStock],
  );
  return (
    <StockLevelsPreview
      onHand={onHand}
      replenishment={replenishment}
      safetyStock={safetyStock}
      reorderPoint={reorderPoint}
      maxStock={maxStock}
      uomSymbol={uomSymbol}
      display={display}
    />
  );
};
