import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { leadTimeText, orderByFor, type PurchaseScheduleDates, purchaseScheduleOf } from './purchaseSchedule';
import { ScheduleStatus } from './ScheduleStatus';
import { ScheduleTrack } from './ScheduleTrack';

interface AllocationSchedulePreviewProps {
  neededBy: string | null;
  // The order date being entered, else none: it orders as of today
  orderDate: string | null;
  // Today at the item's site
  today: string;
  // The picked supplier's lead time; undefined until a supplier is picked
  leadTimeDays: number | null | undefined;
}

// How the allocation being made would run: today (or its order date) to the order-by day the picked supplier's lead time
// leaves before the item is needed, updated as the supplier or the order date changes
export const AllocationSchedulePreview: React.FC<AllocationSchedulePreviewProps> = ({
  neededBy,
  orderDate,
  today,
  leadTimeDays,
}) => {
  const fmt = useFormatters();
  if (leadTimeDays === undefined) {
    return <span className="text-muted-foreground text-sm">Pick a supplier to see when it must be ordered by.</span>;
  }
  const dates: PurchaseScheduleDates = {
    neededBy,
    orderBy: neededBy === null ? null : orderByFor(neededBy, leadTimeDays),
    orderDay: orderDate ?? today,
    ordersToday: orderDate === null,
    today,
    leadTimeDays,
    expectedDeliveryDate: null,
    released: false,
    fullyReceived: false,
    allocated: true,
    suppliers: [],
  };
  const schedule = purchaseScheduleOf(dates, (date) => `${fmt.date(date).primary}`);
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 px-4 py-3">
      {schedule.points.length > 1 && <ScheduleTrack schedule={schedule} size="lg" />}
      <ScheduleStatus tone={schedule.tone} status={schedule.status} size="sm" />
      <span className="text-muted-foreground text-xs">
        {neededBy === null ? 'No needed-by date' : `Needed by ${fmt.date(neededBy).primary}`}
        {` · ${leadTimeText(leadTimeDays)}`}
      </span>
    </div>
  );
};
