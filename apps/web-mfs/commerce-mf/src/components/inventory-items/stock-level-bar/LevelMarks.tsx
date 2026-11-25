import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import type React from 'react';
import type { SiteStockDisplay } from '@/schemas/inventory-items';
import { type LevelMark, withUnit } from './stockLevelLayout';
import { TipRow } from './TipRow';

interface LevelMarksProps {
  marks: LevelMark[];
  onHand: number;
  uomSymbol: string;
  // Each level's quantity, in the item's display unit where known
  quantityOf: (mark: LevelMark) => string;
  // How far the stock on hand is from each level in the item's display unit; left out, the gap reads in the primary unit
  display?: SiteStockDisplay;
}

// A notch cut across the bar at each level, the reorder point's darkest; hovering one shows the level and how far the
// stock on hand is from it
export const LevelMarks: React.FC<LevelMarksProps> = ({ marks, onHand, uomSymbol, quantityOf, display }) => {
  const fmt = useFormatters();
  return marks.map((mark) => {
    const gapInDisplay = display?.[`${mark.keys[0]}Gap`];
    const gap = gapInDisplay
      ? fmt.quantity(gapInDisplay).primary
      : withUnit(fmt, Math.abs(onHand - mark.quantity), uomSymbol);
    const fromLevel =
      onHand === mark.quantity ? 'At the level' : `${gap} ${onHand > mark.quantity ? 'above' : 'below'}`;
    return (
      <Tooltip
        key={mark.name}
        content={
          <div className="flex min-w-44 flex-col gap-1">
            <span className="font-medium">{mark.label}</span>
            <TipRow label="Level" value={quantityOf(mark)} />
            <TipRow label="On hand" value={fromLevel} />
          </div>
        }
      >
        <span
          className="group absolute -top-1 -bottom-1 z-10 w-1 -translate-x-1/2 rounded-sm bg-card"
          style={{ left: `${mark.at}%` }}
        >
          <span
            className={cn(
              'absolute inset-x-px inset-y-0.5 rounded-sm group-hover:bg-foreground',
              mark.isKey ? 'bg-foreground' : 'bg-foreground/45',
            )}
          />
        </span>
      </Tooltip>
    );
  });
};
