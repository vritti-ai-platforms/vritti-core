import { cn } from '@vritti/quantum-ui/cn';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import type React from 'react';
import { TipRow } from './TipRow';

export interface OnOrderSegment {
  kind: 'onPo' | 'requested' | 'transfer' | 'adding';
  // The segment's share of the track, in percent
  width: number;
  label: string;
  // Whether what is on purchases is on purchases other than the one being built
  onOtherPurchases?: boolean;
  // Of a transfer segment, the part already issued and on its way
  inTransit?: string;
}

const SEGMENT_TIP: Record<OnOrderSegment['kind'], string> = {
  onPo: 'On POs',
  requested: 'On purchase, not on a PO yet',
  transfer: 'On stock transfers',
  adding: 'This purchase',
};

const SEGMENT_CLASS: Record<OnOrderSegment['kind'], string> = {
  onPo: 'motion-safe:animate-stripe-drift',
  requested: 'ring-1 ring-group-blue/55 ring-inset',
  transfer: 'motion-safe:animate-stripe-drift',
  adding: '',
};

// Stripes in blue: solid ones drifting along for quantity on POs, faint still ones for quantity only requested; stock
// coming on transfers from our own sites drifts in teal; the quantity being added is the PO stripe in navy — the colour of
// Needs Purchase — leaning the other way, so it reads apart
const SEGMENT_STYLE: Partial<Record<OnOrderSegment['kind'], React.CSSProperties>> = {
  onPo: {
    backgroundImage:
      'repeating-linear-gradient(-45deg, var(--group-blue) 0 3px, color-mix(in oklch, var(--group-blue) 28%, var(--card)) 3px 6px)',
  },
  transfer: {
    backgroundImage:
      'repeating-linear-gradient(-45deg, var(--group-teal) 0 3px, color-mix(in oklch, var(--group-teal) 28%, var(--card)) 3px 6px)',
  },
  adding: {
    backgroundImage:
      'repeating-linear-gradient(45deg, var(--notice) 0 3px, color-mix(in oklch, var(--notice) 28%, var(--card)) 3px 6px)',
  },
  requested: {
    backgroundColor: 'color-mix(in oklch, var(--group-blue) 8%, var(--card))',
    backgroundImage:
      'repeating-linear-gradient(-45deg, color-mix(in oklch, var(--group-blue) 45%, transparent) 0 1.5px, transparent 1.5px 5px)',
  },
};

// What is on its way, continuing the bar from the stock on hand: what is on purchase orders, what is only requested on
// open purchases, what is coming on stock transfers, and on the Add Items page the quantity being added; hovering one
// names it
export const OnOrderSegments: React.FC<{ segments: OnOrderSegment[] }> = ({ segments }) =>
  segments.map((segment) => (
    <Tooltip
      key={segment.kind}
      content={
        <div className="min-w-44">
          <TipRow
            label={
              segment.kind === 'requested' && segment.onOtherPurchases
                ? 'On other purchase, not on a PO yet'
                : SEGMENT_TIP[segment.kind]
            }
            value={segment.label}
          />
          {segment.inTransit && <TipRow label="Of which in transit" value={segment.inTransit} />}
        </div>
      }
    >
      <span
        className={cn(
          'h-full min-w-0.5 shrink-0 hover:brightness-110 motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out',
          SEGMENT_CLASS[segment.kind],
        )}
        style={{ ...SEGMENT_STYLE[segment.kind], width: `${segment.width}%` }}
      />
    </Tooltip>
  ));
