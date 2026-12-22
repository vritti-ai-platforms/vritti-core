import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { TriangleAlert } from 'lucide-react';
import type React from 'react';
import { leadTimeText, type PurchaseScheduleDates, purchaseScheduleOf, schedulePointLabel } from './purchaseSchedule';
import { ScheduleStatus } from './ScheduleStatus';
import { ScheduleTrack } from './ScheduleTrack';

// Labels closer than this share no row: the next one drops below
const LABEL_GAP = 0.2;

// A purchase item's schedule on its own page: where it stands, its dates on a track each labelled under its mark, and
// its supplier's lead time
export const PurchaseScheduleCard: React.FC<{ dates: PurchaseScheduleDates }> = ({ dates }) => {
  const fmt = useFormatters();
  const schedule = purchaseScheduleOf(dates, (date) => `${fmt.date(date).primary}`);
  const labelled = [...schedule.points].sort((a, b) => a.at - b.at);
  let previousAt = Number.NEGATIVE_INFINITY;
  let row = 0;
  const labels = labelled.map((point) => {
    row = point.at - previousAt < LABEL_GAP ? (row + 1) % 2 : 0;
    previousAt = point.at;
    const align = point.at < 0.15 ? 'start' : point.at > 0.85 ? 'end' : 'center';
    return { point, row, align };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Schedule</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ScheduleStatus tone={schedule.tone} status={schedule.status} size="lg" />
        {schedule.points.length > 0 && (
          <div className="flex flex-col gap-2">
            <ScheduleTrack schedule={schedule} size="lg" />
            <div className={cn('relative mx-2', labels.some((label) => label.row === 1) ? 'h-20' : 'h-10')}>
              {labels.map(({ point, row: labelRow, align }) => (
                <span
                  key={point.kind}
                  className={cn(
                    'absolute flex flex-col whitespace-nowrap',
                    labelRow === 1 ? 'top-10' : 'top-0',
                    align === 'start' && 'items-start',
                    align === 'center' && '-translate-x-1/2 items-center',
                    align === 'end' && '-translate-x-full items-end',
                  )}
                  style={{ left: `${point.at * 100}%` }}
                >
                  <span className="text-muted-foreground text-xs">{schedulePointLabel(point.kind)}</span>
                  <span className="font-medium text-sm">{fmt.date(point.date).primary}</span>
                </span>
              ))}
            </div>
          </div>
        )}
        {dates.suppliers.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-xs">By supplier</span>
            {dates.suppliers.map((supplier) => (
              <div key={supplier.name} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-1.5">
                  {supplier.late && <TriangleAlert className="size-3.5 text-warning-ink" aria-label="Late to order" />}
                  {supplier.name}
                </span>
                <span className="text-muted-foreground">
                  {supplier.orderBy !== null && (
                    <span className="text-foreground">{`Order by ${fmt.date(supplier.orderBy).primary} · `}</span>
                  )}
                  {leadTimeText(supplier.leadTimeDays)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">
            Not allocated yet: each supplier's lead time sets its own order-by date.
          </span>
        )}
      </CardContent>
    </Card>
  );
};
