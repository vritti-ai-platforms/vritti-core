import Decimal from '@vritti/quantum-ui/decimal';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import {
  type SiteStockDisplay,
  type SiteStockLocationData,
  type StockStatus,
  stockStatusConfig,
} from '@/schemas/inventory-items';
import { type ReplenishmentMethod, ReplenishmentMethodValues } from '@/schemas/site-items';
import { LevelMarks } from './LevelMarks';
import { LevelRuler } from './LevelRuler';
import { OnHandBar } from './OnHandBar';
import { type OnOrderSegment, OnOrderSegments } from './OnOrderSegments';
import { OrderBracket } from './OrderBracket';
import { barPosition, type LevelMark, levelMarks, placeLabels, type StockLevels, withUnit } from './stockLevelLayout';
import { useElementWidths } from './useElementWidths';

// A quantity about to be added to a purchase, drawn after what is already on order
export interface AddingQuantity {
  primaryQty: number;
  // It, and where the stock lands with it, in the item's display unit
  display: DisplayQuantity | null;
  lands: DisplayQuantity | null;
  // How far past the maximum the stock lands with it, in the item's display unit; null within the maximum or without one
  overMax: DisplayQuantity | null;
  // How much more reaches the maximum with it, never below 0, in the item's display unit; null without a maximum
  toMax: DisplayQuantity | null;
}

interface StockLevelBarProps {
  onHand: number;
  // Null while the site does not carry the item; manual replenishment draws no levels
  replenishment: ReplenishmentMethod | null;
  safetyStock: number | null;
  reorderPoint: number | null;
  maxStock: number | null;
  // Colours the on-hand bar; left out, it is drawn in the neutral colour
  status?: StockStatus;
  // Levels being typed into a form rather than saved: the ones it still needs are shown faded on the ruler
  preview?: boolean;
  uomSymbol: string;
  // Splits the on-hand bar into one segment per location holding the stock; left out, the bar is one piece
  locations?: SiteStockLocationData[];
  // The stock, levels and what is on order in the item's display unit, as the server sent them; left out for levels
  // being typed, which are labelled in the primary unit
  display?: SiteStockDisplay;
  // Open on purchase orders, still only requested on open purchases, coming on stock transfers and the part of that
  // already in transit, and requested from the site on transfers not yet issued, in the primary unit
  onPo?: number;
  requested?: number;
  incomingTransfer?: number;
  inTransit?: number;
  committed?: number;
  adding?: AddingQuantity;
  // Shown while building a purchase that holds none of the item, so what is on purchases is on other ones
  onOtherPurchases?: boolean;
  // Leaves out the level labels, for narrow places; the notches still name their levels on hover
  compact?: boolean;
}

const TRACK = 'relative h-2.5 w-full rounded-full';

// A gauge of the site's stock against its levels: the stock on hand from zero in its status colour, then what is on its
// way — on purchase orders, only requested, on stock transfers, and on the Add Items page what is being added — with the
// levels notched across it, named on a ruler above, and a bracket below summing what is coming, what transfers to other
// sites commit and where the stock lands. Manual
// replenishment draws no levels; a site that does not carry the item draws an empty outline
export const StockLevelBar: React.FC<StockLevelBarProps> = ({
  onHand,
  replenishment,
  safetyStock,
  reorderPoint,
  maxStock,
  status,
  preview = false,
  uomSymbol,
  locations,
  display,
  onPo = 0,
  requested = 0,
  incomingTransfer = 0,
  inTransit = 0,
  committed = 0,
  adding,
  onOtherPurchases = false,
  compact = false,
}) => {
  const fmt = useFormatters();
  const { widths, measure } = useElementWidths();

  if (replenishment === null && !preview) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        {!compact && <LevelRuler labels={[]} quantityOf={() => ''} note="Not carried at this site" measure={measure} />}
        <div role="img" aria-label="Not carried at this site" className={`${TRACK} border border-dashed`} />
      </div>
    );
  }

  const manual = replenishment === ReplenishmentMethodValues.MANUAL;
  const levels: StockLevels = manual
    ? { safetyStock: null, reorderPoint: null, maxStock: null }
    : { safetyStock, reorderPoint, maxStock };
  const addingQty = adding?.primaryQty ?? 0;
  const lands = new Decimal(onHand)
    .plus(onPo)
    .plus(requested)
    .plus(incomingTransfer)
    .plus(addingQty)
    .minus(committed)
    .toNumber();
  const position = barPosition(levels, lands);
  const marks = levelMarks(levels, position);
  const inDisplay = (qty: number, shown: DisplayQuantity | null | undefined): string =>
    display ? String(fmt.quantity(shown).primary) : withUnit(fmt, qty, uomSymbol);
  const levelQuantity = (mark: LevelMark) => inDisplay(mark.quantity, display?.[mark.keys[0]]);
  // A level on the ruler as one figure in the item's display unit ("1.5 box", not "1 box + 5 strip"), so the labels stay
  // short; the notch's tooltip keeps the full breakdown
  const rulerQuantity = (mark: LevelMark) => {
    const shown = display?.[mark.keys[0]];
    return shown
      ? `${fmt.number(shown.displayUomQty).primary} ${shown.displayUomSymbol}`
      : withUnit(fmt, mark.quantity, uomSymbol);
  };
  const unset = preview && !manual ? [reorderPoint === null && 'Reorder', maxStock === null && 'Max'] : [];

  const segments: OnOrderSegment[] = [
    { kind: 'onPo' as const, qty: onPo, label: inDisplay(onPo, display?.onPo) },
    { kind: 'requested' as const, qty: requested, label: inDisplay(requested, display?.requested) },
    { kind: 'transfer' as const, qty: incomingTransfer, label: inDisplay(incomingTransfer, display?.incomingTransfer) },
    { kind: 'adding' as const, qty: addingQty, label: inDisplay(addingQty, adding?.display) },
  ]
    .filter((segment) => segment.qty > 0)
    .map(({ kind, qty, label }) => ({
      kind,
      width: position(qty),
      label,
      onOtherPurchases,
      inTransit: kind === 'transfer' && inTransit > 0 ? inDisplay(inTransit, display?.inTransit) : undefined,
    }));

  const coming = [
    onPo > 0 && `+${inDisplay(onPo, display?.onPo)} on PO`,
    requested > 0 &&
      `+${inDisplay(requested, display?.requested)} on ${onOtherPurchases ? 'other purchase' : 'purchase'}`,
    incomingTransfer > 0 && `+${inDisplay(incomingTransfer, display?.incomingTransfer)} on transfer`,
    addingQty > 0 && `+${inDisplay(addingQty, adding?.display)} on this purchase`,
    committed > 0 && `−${inDisplay(committed, display?.committed)} committed`,
  ].filter((part): part is string => Boolean(part));
  const landsLabel = adding ? inDisplay(lands, adding.lands) : inDisplay(lands, display?.withOrders);
  // With nothing on hand and one thing coming, the stock lands at just that, so the bracket doesn't say it twice
  const landsShown = onHand > 0 || coming.length > 1 ? landsLabel : undefined;

  const onHandLabel = inDisplay(onHand, display?.onHand);
  const summary = [
    `${onHandLabel} on hand${status ? `, ${stockStatusConfig[status].label.toLowerCase()}` : ''}`,
    coming.length > 0 && `${coming.join(', ')}, landing at ${landsLabel}`,
  ]
    .filter(Boolean)
    .join('; ');

  return (
    <div className="flex min-w-0 flex-col gap-1">
      {!compact && (
        <LevelRuler
          labels={placeLabels(marks, widths.bar ?? 0, widths)}
          quantityOf={rulerQuantity}
          unset={unset.filter((name): name is string => Boolean(name))}
          note={manual ? 'No levels · replenished manually' : undefined}
          measure={measure}
        />
      )}
      <div ref={measure} data-measure="bar" role="img" aria-label={summary} className={`${TRACK} bg-progress-track`}>
        <div className="absolute inset-0 flex gap-0.5 overflow-hidden rounded-full [&>*:last-child]:rounded-r-full">
          {onHand > 0 && (
            <OnHandBar
              onHand={onHand}
              width={position(onHand)}
              position={position}
              status={status}
              uomSymbol={uomSymbol}
              locations={locations}
              locationDisplays={display?.locations}
            />
          )}
          <OnOrderSegments segments={segments} />
        </div>
        <LevelMarks marks={marks} onHand={onHand} uomSymbol={uomSymbol} quantityOf={levelQuantity} display={display} />
      </div>
      {coming.length > 0 && (
        <OrderBracket from={position(onHand)} to={position(lands)} coming={coming} lands={landsShown} />
      )}
    </div>
  );
};
