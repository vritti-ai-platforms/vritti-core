import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import type { UomData } from '@/schemas/uom';

// How much of the unit it is sized in a unit comes to; a main unit is sized in none
export const UomSizeCell: React.FC<{ unit: UomData }> = ({ unit }) => {
  const fmt = useFormatters();
  if (unit.baseOffset !== null) return <span className="text-muted-foreground">For product properties only</span>;
  if (unit.baseSymbol === null) return <span className="text-muted-foreground">—</span>;
  return (
    // Each side stays whole, so a long size wraps before its equals sign rather than being cut off
    <span className="font-mono">
      <span className="whitespace-nowrap">
        {fmt.number(unit.uomQty).primary} {unit.symbol}
      </span>{' '}
      <span className="whitespace-nowrap">
        = {fmt.number(unit.baseUomQty).primary} {unit.baseSymbol}
      </span>
    </span>
  );
};
