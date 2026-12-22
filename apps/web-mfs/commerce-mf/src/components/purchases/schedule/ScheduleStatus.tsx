import { cn } from '@vritti/quantum-ui/cn';
import { CalendarClock, CircleCheck, TriangleAlert } from 'lucide-react';
import type React from 'react';
import type { ScheduleTone } from './purchaseSchedule';

const TONE_ICON: Record<ScheduleTone, { icon: typeof CircleCheck; className: string }> = {
  good: { icon: CircleCheck, className: 'text-success-ink' },
  warning: { icon: TriangleAlert, className: 'text-warning-ink' },
  neutral: { icon: CalendarClock, className: 'text-muted-foreground' },
};

// Where a line's schedule stands, in words beside an icon of its tone
export const ScheduleStatus: React.FC<{
  tone: ScheduleTone;
  status: string;
  size: 'sm' | 'lg';
  className?: string;
}> = ({ tone, status, size, className }) => {
  const { icon: Icon, className: iconClassName } = TONE_ICON[tone];
  return (
    <span className={cn('flex items-center gap-1.5', size === 'lg' ? 'text-sm' : 'text-xs', className)}>
      <Icon className={cn(size === 'lg' ? 'size-4' : 'size-3.5', 'shrink-0', iconClassName)} aria-hidden />
      <span className={tone === 'neutral' ? 'text-muted-foreground' : 'text-foreground'}>{status}</span>
    </span>
  );
};
