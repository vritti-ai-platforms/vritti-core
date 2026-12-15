import { StringCell } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import type { StockTransferReceiptPlanLine } from '@/schemas/stock-transfers';

// An issued batch in transit: the item, its batch and expiry, and the issue it left on
export const StockTransferPlanLineLabel: React.FC<{ line: StockTransferReceiptPlanLine }> = ({ line }) => {
  const fmt = useFormatters();
  const batch = line.lotNumber
    ? [`Batch ${line.lotNumber}`, line.expiryDate ? `exp. ${fmt.date(line.expiryDate).primary}` : '']
        .filter(Boolean)
        .join(' · ')
    : 'No batch';
  return (
    <div className="flex min-w-0 flex-col">
      <Typography variant="body2" className="font-medium">
        {line.item.name}
      </Typography>
      <Typography variant="caption" intent="muted">
        {batch} · <StringCell value={line.issueNumber} mono className="inline" />
      </Typography>
    </div>
  );
};
