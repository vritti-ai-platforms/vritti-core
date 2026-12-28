import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import type { FigureEntry, SizeEntry } from '@/schemas/measures';

// A figure in the unit it was entered in; none renders as a dash
export const FigureText: React.FC<{ entry: FigureEntry | null }> = ({ entry }) => {
  const fmt = useFormatters();
  if (entry === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="whitespace-nowrap font-mono">
      {fmt.number(entry.value).primary} {entry.symbol}
    </span>
  );
};

// L × W × H in the unit they were entered in; none renders as a dash
export const SizeText: React.FC<{ size: SizeEntry | null }> = ({ size }) => {
  const fmt = useFormatters();
  if (size === null) return <span className="text-muted-foreground">—</span>;
  const side = (value: number | null) => (value === null ? '—' : fmt.number(value).primary);
  return (
    <span className="whitespace-nowrap font-mono">
      {side(size.length)} × {side(size.width)} × {side(size.height)} {size.symbol}
    </span>
  );
};
