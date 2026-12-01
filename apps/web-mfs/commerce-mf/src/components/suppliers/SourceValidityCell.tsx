import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';

interface SourceValidityCellProps {
  validFrom: string | null;
  validTo: string | null;
}

// When a source list entry is valid: always, from a day, until a day, or between two
export const SourceValidityCell: React.FC<SourceValidityCellProps> = ({ validFrom, validTo }) => {
  const fmt = useFormatters();
  if (!validFrom && !validTo) return <span className="text-muted-foreground">Always</span>;
  if (!validTo) return <span>From {fmt.date(validFrom).primary}</span>;
  if (!validFrom) return <span>Until {fmt.date(validTo).primary}</span>;
  return (
    <span>
      {fmt.date(validFrom).primary} – {fmt.date(validTo).primary}
    </span>
  );
};
