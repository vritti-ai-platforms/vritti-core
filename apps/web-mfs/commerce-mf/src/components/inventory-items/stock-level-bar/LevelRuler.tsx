import { cn } from '@vritti/quantum-ui/cn';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import type { LabelAnchor, PlacedLabel } from './stockLevelLayout';

interface LevelRulerProps {
  labels: PlacedLabel[];
  // Each label's quantity, in the item's display unit where known
  quantityOf: (label: PlacedLabel) => string;
  // Levels the replenishment form still needs, drawn faded at the end of the ruler
  unset?: string[];
  // Said in place of the levels where there are none to draw
  note?: string;
  // Reports each label's rendered width, so the next layout knows whether it fits
  measure: (node: HTMLElement | null) => void;
}

const ANCHOR_CLASS: Record<LabelAnchor, string> = {
  start: 'translate-x-0',
  center: '-translate-x-1/2',
  end: '-translate-x-full',
};

const RULER_TEXT = 'font-mono text-2xs leading-3.5';
const RULER_NAME = 'tracking-widest uppercase';

// The levels above the bar, like the marks on a ruler: each label hung from its notch, the reorder point drawn strongest;
// a note where there are no levels, and the levels still to be typed faded at the end
export const LevelRuler: React.FC<LevelRulerProps> = ({ labels, quantityOf, unset = [], note, measure }) => (
  <div className="relative h-3.5">
    {note && (
      <Typography
        variant="caption"
        intent="muted"
        className={cn('absolute bottom-0 left-0 whitespace-nowrap', RULER_TEXT)}
      >
        <span className={RULER_NAME}>{note}</span>
      </Typography>
    )}
    {labels.map((label) => (
      <span
        key={label.name}
        ref={measure}
        data-measure={label.name}
        aria-hidden={label.hidden}
        className={cn('absolute bottom-0 whitespace-nowrap', ANCHOR_CLASS[label.anchor], label.hidden && 'invisible')}
        style={{ left: `calc(${label.at}% + ${label.shift}px)` }}
      >
        <Typography
          variant="caption"
          intent={label.isKey ? undefined : 'muted'}
          className={cn(RULER_TEXT, label.isKey && 'text-foreground')}
        >
          <span className={RULER_NAME}>{label.name}</span>
          <span
            className={cn(
              'ml-1 font-semibold tracking-normal tabular-nums',
              label.isKey ? 'text-foreground' : 'text-foreground/75',
            )}
          >
            {quantityOf(label)}
          </span>
        </Typography>
      </span>
    ))}
    {unset.length > 0 && (
      <span className="absolute right-0 bottom-0 flex gap-3 whitespace-nowrap">
        {unset.map((name) => (
          <Typography key={name} variant="caption" intent="muted" className={cn(RULER_TEXT, 'opacity-70')}>
            <span className={RULER_NAME}>{name}</span>
            <span className="ml-1">—</span>
          </Typography>
        ))}
      </span>
    )}
  </div>
);
