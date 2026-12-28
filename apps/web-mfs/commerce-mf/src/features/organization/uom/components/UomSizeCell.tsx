import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import type { UomData } from '@/schemas/uom';

// How much of the unit it is sized in a unit comes to; a main unit is sized in none
export const UomSizeCell: React.FC<{ unit: UomData }> = ({ unit }) => {
  const fmt = useFormatters();
  if (unit.baseOffset !== null) return <span className="text-muted-foreground">For product properties only</span>;
  if (unit.baseSymbol === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="whitespace-nowrap font-mono">
      {fmt.number(unit.uomQty).primary} {unit.symbol} = {fmt.number(unit.baseUomQty).primary} {unit.baseSymbol}
    </span>
  );
};
