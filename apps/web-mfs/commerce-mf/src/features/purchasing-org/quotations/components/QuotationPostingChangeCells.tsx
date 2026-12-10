import { cn } from '@vritti/quantum-ui/cn';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { useFormatters } from '@vritti/quantum-ui/hooks';
import { formatCurrencyMajor } from '@vritti/quantum-ui/money';
import {
  ArrowRight,
  Hash,
  type LucideIcon,
  Minus,
  PackagePlus,
  Receipt,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  QUOTATION_POSTING_CHANGE_LABELS,
  type QuotationPostingChange,
  type QuotationPostingChangeKind,
  QuotationPostingChangeKindValues,
} from '@/schemas/quotations';

type Formatters = ReturnType<typeof useFormatters>;

interface KindTone {
  icon: LucideIcon;
  tile: string;
  arrow: string;
  chip: string;
}

const NOTHING = '—';

const KIND_LABELS: Record<QuotationPostingChangeKind, string> = {
  PRICE_SET: 'Price',
  SUPPLIER_ITEM_CREATED: 'Item',
  SUPPLIER_ITEM_CODE_SET: 'Code',
  MRP_CREATED: 'MRP',
};

const KIND_TONES: Record<QuotationPostingChangeKind, KindTone> = {
  PRICE_SET: {
    icon: Tag,
    tile: 'bg-group-blue/15 text-group-blue ring-group-blue/25',
    arrow: 'text-group-blue',
    chip: 'bg-group-blue/12 text-foreground ring-group-blue/30 [&>svg]:text-group-blue',
  },
  SUPPLIER_ITEM_CREATED: {
    icon: PackagePlus,
    tile: 'bg-group-teal/15 text-group-teal ring-group-teal/25',
    arrow: 'text-group-teal',
    chip: 'bg-group-teal/12 text-foreground ring-group-teal/30 [&>svg]:text-group-teal',
  },
  SUPPLIER_ITEM_CODE_SET: {
    icon: Hash,
    tile: 'bg-group-violet/15 text-group-violet ring-group-violet/25',
    arrow: 'text-group-violet',
    chip: 'bg-group-violet/12 text-foreground ring-group-violet/30 [&>svg]:text-group-violet',
  },
  MRP_CREATED: {
    icon: Receipt,
    tile: 'bg-group-amber/20 text-group-amber ring-group-amber/30',
    arrow: 'text-group-amber',
    chip: 'bg-group-amber/15 text-foreground ring-group-amber/35 [&>svg]:text-group-amber',
  },
};

// The before and after a change shows, as text, so the table can size their slots to its longest
export function postingChangeTexts(change: QuotationPostingChange): { before: string; after: string } {
  const amount = (value: CurrencyValue | null) =>
    value ? formatCurrencyMajor(Number(value.value), value.currency) : NOTHING;
  switch (change.kind) {
    case QuotationPostingChangeKindValues.PRICE_SET:
      return { before: amount(change.previousPrice), after: amount(change.price) };
    case QuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET:
      return { before: change.previousSupplierItemCode ?? NOTHING, after: change.supplierItemCode ?? NOTHING };
    case QuotationPostingChangeKindValues.SUPPLIER_ITEM_CREATED:
      return { before: NOTHING, after: change.supplierItemCode ?? NOTHING };
    case QuotationPostingChangeKindValues.MRP_CREATED:
      return { before: NOTHING, after: amount(change.mrp) };
  }
}

// The widest before and after on the page, in characters
export function postingChangeSlots(changes: QuotationPostingChange[]): { before: number; after: number } {
  const texts = changes.map(postingChangeTexts);
  return {
    before: Math.max(1, ...texts.map((text) => text.before.length)),
    after: Math.max(1, ...texts.map((text) => text.after.length)),
  };
}

// One change the posting made, on one line: a tile in its kind's colour, the kind, then before → after and its chip;
// the before and after slots are as wide as the page's longest and the chip's is fixed, so every row is as wide as the
// next and, centred in the column, arrows, decimals and chips line up
export const QuotationPostingChangeEntry = ({
  change,
  fmt,
  slots,
}: {
  change: QuotationPostingChange;
  fmt: Formatters;
  slots: { before: number; after: number };
}) => {
  const tone = KIND_TONES[change.kind];
  const Icon = tone.icon;
  const { before, after } = postingChangeTexts(change);
  const isAmount =
    change.kind === QuotationPostingChangeKindValues.PRICE_SET ||
    change.kind === QuotationPostingChangeKindValues.MRP_CREATED;
  const hadBefore = before !== NOTHING;
  return (
    <div className="flex w-full items-center justify-center gap-2.5 text-left">
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset', tone.tile)}>
        <Icon className="size-4" />
      </span>
      <span
        className="w-12 shrink-0 font-medium text-muted-foreground text-xs uppercase tracking-wide"
        title={QUOTATION_POSTING_CHANGE_LABELS[change.kind]}
      >
        {KIND_LABELS[change.kind]}
      </span>
      <span className="flex items-center gap-2 whitespace-nowrap font-mono text-sm leading-tight">
        <span
          className={cn(
            'shrink-0 text-right text-muted-foreground',
            hadBefore && 'line-through decoration-muted-foreground/60',
          )}
          style={{ width: `${slots.before}ch` }}
        >
          {before}
        </span>
        <ArrowRight className={cn('size-3.5 shrink-0', hadBefore ? tone.arrow : 'text-muted-foreground')} />
        <span
          className={cn('shrink-0 font-semibold text-foreground', isAmount ? 'text-right' : 'text-left')}
          style={{ width: `${slots.after}ch` }}
        >
          {after}
        </span>
        <span className="flex w-20 shrink-0">
          <ChangeChip change={change} fmt={fmt} tone={tone} />
        </span>
      </span>
    </div>
  );
};

// A price's move from the one it replaced, or New for what the posting brought in; nothing for a changed code
const ChangeChip = ({ change, fmt, tone }: { change: QuotationPostingChange; fmt: Formatters; tone: KindTone }) => {
  switch (change.kind) {
    case QuotationPostingChangeKindValues.PRICE_SET:
      return change.previousPrice ? (
        <PriceMove percent={change.priceChangePercent} tone={tone} fmt={fmt} />
      ) : (
        <Chip tone={tone}>New</Chip>
      );
    case QuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET:
      return null;
    default:
      return <Chip tone={tone}>New</Chip>;
  }
};

// How far a price moved, signed in percent with its direction; prices in different currencies aren't compared
const PriceMove = ({ percent, tone, fmt }: { percent: number | null; tone: KindTone; fmt: Formatters }) => {
  if (percent === null) return <Chip tone={tone}>Other currency</Chip>;
  const Icon = percent > 0 ? TrendingUp : percent < 0 ? TrendingDown : Minus;
  return (
    <Chip tone={tone}>
      <Icon className="size-3" />
      {`${percent > 0 ? '+' : ''}${fmt.number(percent).primary}%`}
    </Chip>
  );
};

const Chip = ({ tone, children }: { tone: KindTone; children: ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full px-1.5 py-px font-medium font-sans text-xs ring-1 ring-inset',
      tone.chip,
    )}
  >
    {children}
  </span>
);
