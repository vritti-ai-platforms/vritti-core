import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SegmentedProgress, SegmentedProgressKey } from '@vritti/quantum-ui/SegmentedProgress';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import type { StockTransferProgress } from '@/schemas/stock-transfers';

type ProgressStage = Exclude<keyof StockTransferProgress, 'requestedQty' | 'issuedQty'>;

// The bar's stages in pipeline order, and the grey track for what is still to issue
const STOCK_TRANSFER_PROGRESS: { track: string; segments: { key: ProgressStage; label: string }[] } = {
  track: 'To issue',
  segments: [
    { key: 'inTransitQty', label: 'In transit' },
    { key: 'receivedQty', label: 'Received' },
    { key: 'writtenOffQty', label: 'Written off' },
    { key: 'cancelledQty', label: 'Cancelled' },
  ],
};

// A stage's share of what was requested, as a percentage; none of nothing requested
function shareOf(qty: number, requestedQty: number): number {
  if (requestedQty <= 0) return 0;
  return new Decimal(qty).div(requestedQty).times(100).toNumber();
}

// The progress column's header: its name and the key to the bar's stages
export const StockTransferProgressHeader: React.FC = () => (
  <div className="flex flex-col items-center gap-1">
    <span>Progress</span>
    <SegmentedProgressKey
      items={STOCK_TRANSFER_PROGRESS.segments}
      trackLabel={STOCK_TRANSFER_PROGRESS.track}
      className="justify-center font-normal"
    />
  </div>
);

interface StockTransferProgressCellProps {
  itemCount: number;
  progress: StockTransferProgress;
}

// How far a transfer has got: what of the requested stock is in transit, received, written off or cancelled, with its
// item count and how much has been received
export const StockTransferProgressCell: React.FC<StockTransferProgressCellProps> = ({ itemCount, progress }) => {
  const fmt = useFormatters();
  return (
    <div className="flex min-w-32 flex-col gap-1.5">
      <SegmentedProgress
        trackLabel={STOCK_TRANSFER_PROGRESS.track}
        segments={STOCK_TRANSFER_PROGRESS.segments.map(({ key, label }) => ({
          key,
          label,
          value: shareOf(progress[key], progress.requestedQty),
        }))}
      />
      <Typography variant="caption" intent="muted">
        {`${pluralize('item', itemCount, true)} · ${fmt.percent(shareOf(progress.receivedQty, progress.requestedQty)).primary} received`}
      </Typography>
    </div>
  );
};
