import type { Formatters } from '@vritti/quantum-ui/hooks';

const SCALE_HEADROOM = 1.08;
// How far past the reorder point the scale reaches while the maximum stock is still to be typed
const UNSET_MAX_REACH = 1.6;
const LABEL_GAP_PX = 10;

export type LevelKey = 'safetyStock' | 'reorderPoint' | 'maxStock';

export type StockLevels = Record<LevelKey, number | null>;

export type LabelAnchor = 'start' | 'center' | 'end';

export type BarPosition = (quantity: number) => number;

// A notch on the bar: one level, or several set at the same quantity
export interface LevelMark {
  keys: LevelKey[];
  // The short name on the ruler ("Reorder = Max") and the full one in the tooltip
  name: string;
  label: string;
  quantity: number;
  at: number;
  // The reorder point, the line orders are judged against
  isKey: boolean;
}

export interface PlacedLabel extends LevelMark {
  anchor: LabelAnchor;
  // Pixels the label moves off its anchor to stay within the bar
  shift: number;
  // Left out where it would run into a label placed before it
  hidden: boolean;
}

const LEVELS: { key: LevelKey; name: string; label: string }[] = [
  { key: 'safetyStock', name: 'Safety', label: 'Safety stock' },
  { key: 'reorderPoint', name: 'Reorder', label: 'Reorder point' },
  { key: 'maxStock', name: 'Max', label: 'Maximum stock' },
];

// The ruler places the reorder point first, then the maximum, then the safety stock
const LABEL_PRIORITY: LevelKey[] = ['reorderPoint', 'maxStock', 'safetyStock'];

const ANCHOR_SHARE: Record<LabelAnchor, number> = { start: 0, center: 0.5, end: 1 };

// A quantity with the item's unit
export function withUnit(fmt: Formatters, quantity: number, uomSymbol: string): string {
  return `${fmt.number(quantity).primary} ${uomSymbol}`;
}

// The bar's scale: a little past the maximum stock, or past where the stock lands with what is on order when that is
// higher; with no maximum yet, well past the reorder point
export function barPosition(levels: StockLevels, extent: number): BarPosition {
  const reach = levels.maxStock ?? (levels.reorderPoint ?? 0) * UNSET_MAX_REACH;
  const scale = Math.max(reach, extent, 1) * SCALE_HEADROOM;
  return (quantity) => Math.min((Math.max(quantity, 0) / scale) * 100, 100);
}

// The levels that are set, each at its notch; levels set at the same quantity share one notch, named together
export function levelMarks(levels: StockLevels, position: BarPosition): LevelMark[] {
  const marks: LevelMark[] = [];
  for (const level of LEVELS) {
    const quantity = levels[level.key];
    if (quantity === null || quantity <= 0) continue;
    const same = marks.find((mark) => mark.quantity === quantity);
    if (same) {
      same.keys.push(level.key);
      same.name = `${same.name} = ${level.name}`;
      same.label = `${same.label} and ${level.label.toLowerCase()}`;
      same.isKey ||= level.key === 'reorderPoint';
      continue;
    }
    marks.push({
      keys: [level.key],
      name: level.name,
      label: level.label,
      quantity,
      at: position(quantity),
      isKey: level.key === 'reorderPoint',
    });
  }
  return marks;
}

// Where a label hangs from its notch: from its start near the left end, its end near the right end, else its middle
function anchorAt(at: number): LabelAnchor {
  if (at < 6) return 'start';
  if (at > 88) return 'end';
  return 'center';
}

// Each notch's label on the ruler, kept within the bar; placed by priority, a label that would run into one already
// placed is hidden — its notch's tooltip still names it. Label widths are the rendered ones, keyed by name
export function placeLabels(marks: LevelMark[], barWidth: number, labelWidths: Record<string, number>): PlacedLabel[] {
  const placed: { left: number; right: number }[] = [];
  const priority = (mark: LevelMark) => Math.min(...mark.keys.map((key) => LABEL_PRIORITY.indexOf(key)));
  const byPriority = [...marks].sort((a, b) => priority(a) - priority(b));
  const result = new Map<LevelMark, PlacedLabel>();
  for (const mark of byPriority) {
    const anchor = anchorAt(mark.at);
    const width = labelWidths[mark.name] ?? 0;
    const natural = (mark.at / 100) * barWidth - width * ANCHOR_SHARE[anchor];
    const left = barWidth > 0 ? Math.max(0, Math.min(natural, barWidth - width)) : natural;
    const right = left + width;
    const hidden = placed.some((other) => left < other.right + LABEL_GAP_PX && right + LABEL_GAP_PX > other.left);
    if (!hidden) placed.push({ left, right });
    result.set(mark, { ...mark, anchor, shift: left - natural, hidden });
  }
  return marks.map((mark) => result.get(mark) as PlacedLabel);
}
