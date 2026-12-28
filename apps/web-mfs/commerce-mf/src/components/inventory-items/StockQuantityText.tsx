import { cn } from '@vritti/quantum-ui/cn';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { piecesText } from '@/schemas/batch-size';

interface StockQuantityTextProps {
  quantity: DisplayQuantity | null;
  // Whole pieces and their unit, for stock counted in pieces of its own weight
  packQty: number | null;
  packUomSymbol: string | null | undefined;
  className?: string;
}

// A stock quantity, with its pieces under it where it is counted in them: "82.537 kg" over "8 wheels"
export const StockQuantityText: React.FC<StockQuantityTextProps> = ({
  quantity,
  packQty,
  packUomSymbol,
  className,
}) => {
  const fmt = useFormatters();
  return (
    <span className="flex flex-col">
      <span className={cn('font-mono', className)}>{fmt.quantity(quantity).primary}</span>
      {packQty !== null && packUomSymbol && (
        <span className="text-xs text-muted-foreground">{piecesText(packQty, packUomSymbol)}</span>
      )}
    </span>
  );
};
