import { cn } from '@vritti/quantum-ui/cn';
import { Flag, Truck } from 'lucide-react';
import type React from 'react';
import type { PurchaseSchedule, SchedulePoint, ScheduleSegment } from './purchaseSchedule';

interface ScheduleTrackProps {
  schedule: PurchaseSchedule;
  size: 'sm' | 'lg';
}

const SEGMENT_CLASS: Record<ScheduleSegment['kind'], string> = {
  toOrder: 'bg-success',
  lateToOrder: 'bg-warning',
  leadTime: 'border-muted-foreground/60 border-t-2 border-dashed',
  lateArrival: 'bg-warning',
};

const position = (at: number): React.CSSProperties => ({ left: `${at * 100}%` });

// One date's mark: today an upright line, the order date a dot, the order-by date a diamond, the needed-by date a flag,
// the expected delivery a truck, each ringed in the surface so marks on the same day stay apart
const PointMark: React.FC<{ point: SchedulePoint; size: ScheduleTrackProps['size'] }> = ({ point, size }) => {
  const box = size === 'lg' ? 'size-3' : 'size-2.5';
  const icon = size === 'lg' ? 'size-4' : 'size-3.5';
  const mark =
    point.kind === 'today' ? (
      <span
        className={cn(size === 'lg' ? 'h-5' : 'h-4', 'block w-0.5 rounded-full bg-primary ring-2 ring-background')}
      />
    ) : point.kind === 'orderDay' ? (
      <span className={cn(box, 'block rounded-full bg-foreground ring-2 ring-background')} />
    ) : point.kind === 'orderBy' ? (
      <span
        className={cn(
          box,
          'block rotate-45 rounded-xs border-2 border-foreground bg-background ring-2 ring-background',
        )}
      />
    ) : point.kind === 'neededBy' ? (
      <Flag className={cn(icon, 'rounded-full bg-background text-foreground')} aria-hidden />
    ) : (
      <Truck className={cn(icon, 'rounded-full bg-background text-foreground')} aria-hidden />
    );
  return (
    <span className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 flex" style={position(point.at)}>
      {mark}
    </span>
  );
};

// A purchase line's dates on one line: green for the time left to order, amber where it is ordered late or arrives
// after it is needed, dashed for the supplier's lead time
export const ScheduleTrack: React.FC<ScheduleTrackProps> = ({ schedule, size }) => (
  <div className={cn('relative mx-2', size === 'lg' ? 'h-5' : 'h-4')}>
    <span className="-translate-y-1/2 absolute inset-x-0 top-1/2 h-0.5 rounded-full bg-border" />
    {schedule.segments.map((segment) => (
      <span
        key={segment.kind}
        className={cn(
          '-translate-y-1/2 absolute top-1/2 rounded-full',
          segment.kind === 'leadTime' ? 'h-0' : size === 'lg' ? 'h-1' : 'h-0.5',
          SEGMENT_CLASS[segment.kind],
        )}
        style={{ left: `${segment.from * 100}%`, width: `${(segment.to - segment.from) * 100}%` }}
      />
    ))}
    {schedule.points.map((point) => (
      <PointMark key={point.kind} point={point} size={size} />
    ))}
  </div>
);
