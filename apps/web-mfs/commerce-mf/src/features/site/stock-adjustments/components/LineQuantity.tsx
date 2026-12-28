import { NumberCell } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { asksForPieces, piecesText } from '@/schemas/batch-size';
import type { StockAdjustmentLineData } from '@/schemas/stock-adjustments';

interface LineQuantityProps {
  inventoryItemId: string;
  line: StockAdjustmentLineData;
}

// A line's quantity as entered; an item counted in pieces also shows the other of its pieces and its weight
export const LineQuantity: React.FC<LineQuantityProps> = ({ inventoryItemId, line }) => {
  const fmt = useFormatters();
  const batchUnit = useBatchUnit(inventoryItemId);

  return (
    <span className="font-mono">
      <NumberCell value={line.uomQty} /> {line.uomSymbol}
      {line.packQty !== null && batchUnit && (
        <span className="text-xs text-muted-foreground">
          {' · '}
          {asksForPieces(batchUnit, line.uomId)
            ? piecesText(line.packQty, batchUnit.symbol)
            : fmt.quantity(line.display.primaryUomQty).primary}
        </span>
      )}
    </span>
  );
};
