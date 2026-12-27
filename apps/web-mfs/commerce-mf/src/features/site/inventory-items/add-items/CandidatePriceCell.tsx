import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import {
  useCandidateReplenishment,
  useCandidateReplenishments,
} from '@/providers/site-items/CandidateReplenishmentsProvider';
import type { CandidateRowRef } from './CandidateLevelField';

// What one stock unit of a candidate is worth to begin with at the site, in the legal entity's currency. A moving
// average may start with none and take its first receipt's; a standard price has to be typed, and a ticked row
// without one says so. It reads its own row from the page's store, so typing never re-renders other rows
export const CandidatePriceCell: React.FC<{ row: CandidateRowRef }> = ({ row }) => {
  const enterPrice = useCandidateReplenishments((state) => state.enterPrice);
  const currencyCode = useWorkspaceCurrency();
  const item = row.original;
  const { entry, check } = useCandidateReplenishment(item);
  const issue = row.getIsSelected() && !check.valid ? check.issues.valuationPrice : undefined;
  return (
    <div className="flex w-full flex-col gap-1.5">
      <CurrencyField
        currencyCode={currencyCode}
        value={entry.valuationPrice}
        positive
        onChange={(price) => enterPrice(item.id, price)}
      />
      {issue ? (
        <Typography variant="caption" intent="error" aria-live="polite">
          {issue}
        </Typography>
      ) : (
        <Typography variant="caption" intent="muted">
          per {item.uomSymbol}
        </Typography>
      )}
    </div>
  );
};
