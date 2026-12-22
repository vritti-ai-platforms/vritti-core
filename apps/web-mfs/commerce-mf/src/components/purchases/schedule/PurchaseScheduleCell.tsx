import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import type React from 'react';
import { leadTimeText, type PurchaseScheduleDates, purchaseScheduleOf, schedulePointLabel } from './purchaseSchedule';
import { ScheduleStatus } from './ScheduleStatus';
import { ScheduleTrack } from './ScheduleTrack';

// The exact dates behind a line's track, earliest first, then each supplier's order-by date and lead time (an
// allocation's own supplier's lead time)
export const ScheduleDetails: React.FC<{ dates: PurchaseScheduleDates }> = ({ dates }) => {
  const fmt = useFormatters();
  const { points } = purchaseScheduleOf(dates, (date) => `${fmt.date(date).primary}`);
  const rows = [...points]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((point) => ({
      label: schedulePointLabel(point.kind),
      value: `${fmt.date(point.date).primary}`,
    }));
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="opacity-70">{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
      {dates.suppliers.length > 0 ? (
        dates.suppliers.map((supplier) => (
          <div key={supplier.name} className="contents">
            <dt className="opacity-70">{supplier.name}</dt>
            <dd>
              {supplier.orderBy === null ? 'No needed-by date' : `Order by ${fmt.date(supplier.orderBy).primary}`}
              {` · ${leadTimeText(supplier.leadTimeDays)}`}
              {supplier.late && ' · late'}
            </dd>
          </div>
        ))
      ) : dates.allocated ? (
        <>
          <dt className="opacity-70">Lead time</dt>
          <dd>{leadTimeText(dates.leadTimeDays)}</dd>
        </>
      ) : (
        <dd className="col-span-2 opacity-70">Not allocated yet</dd>
      )}
    </dl>
  );
};

// A purchase line's schedule in a table cell: its dates on a small track, where it stands and the order date it was given,
// the exact dates on hover
export const PurchaseScheduleCell: React.FC<{ dates: PurchaseScheduleDates }> = ({ dates }) => {
  const fmt = useFormatters();
  const schedule = purchaseScheduleOf(dates, (date) => `${fmt.date(date).primary}`);
  return (
    <Tooltip content={<ScheduleDetails dates={dates} />}>
      <span className="flex w-full min-w-40 flex-col gap-1">
        {schedule.points.length > 1 && <ScheduleTrack schedule={schedule} size="sm" />}
        <ScheduleStatus tone={schedule.tone} status={schedule.status} size="sm" className="justify-center" />
        {!dates.ordersToday && (
          <span className="text-center text-muted-foreground text-xs">
            Order date {fmt.date(dates.orderDay).primary}
          </span>
        )}
      </span>
    </Tooltip>
  );
};
