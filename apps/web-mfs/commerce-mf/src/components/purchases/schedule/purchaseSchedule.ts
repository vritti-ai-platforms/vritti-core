import { differenceInCalendarDays, formatISO, parseISO, subDays } from '@vritti/quantum-ui/date-fns';
import { pluralize } from '@vritti/quantum-ui/pluralize';

// What a purchase line's schedule is drawn from
export interface PurchaseScheduleDates {
  neededBy: string | null;
  orderBy: string | null;
  // Its order date, else today at its site
  orderDay: string;
  // Whether no order date is set, so it orders as of today
  ordersToday: boolean;
  // Today at its site
  today: string;
  leadTimeDays: number | null;
  expectedDeliveryDate: string | null;
  released: boolean;
  // Whether all of it has been received
  fullyReceived: boolean;
  // Whether it is allocated to a supplier: an order-by date comes from a supplier's lead time
  allocated: boolean;
  // Each supplier's own order-by date, for an item allocated to several
  suppliers: SupplierSchedule[];
}

export interface SupplierSchedule {
  name: string;
  orderBy: string | null;
  leadTimeDays: number | null;
  late: boolean;
}

export type ScheduleTone = 'good' | 'warning' | 'neutral';

export type SchedulePointKind = 'today' | 'orderDay' | 'orderBy' | 'neededBy' | 'expected';

export interface SchedulePoint {
  kind: SchedulePointKind;
  date: string;
  // Where it sits on the track, 0 to 1
  at: number;
}

export interface ScheduleSegment {
  from: number;
  to: number;
  // Time left to order, time ordered late, the supplier's lead time, or arriving after it is needed
  kind: 'toOrder' | 'lateToOrder' | 'leadTime' | 'lateArrival';
}

export interface PurchaseSchedule {
  tone: ScheduleTone;
  status: string;
  points: SchedulePoint[];
  segments: ScheduleSegment[];
}

const POINT_LABELS: Record<SchedulePointKind, string> = {
  today: 'Today',
  orderDay: 'Order date',
  orderBy: 'Order by',
  neededBy: 'Needed by',
  expected: 'Expected',
};

export function schedulePointLabel(kind: SchedulePointKind): string {
  return POINT_LABELS[kind];
}

const days = (from: string, to: string) => differenceInCalendarDays(parseISO(to), parseISO(from));

// Where it stands: before release the order-by date and how long is left before it (or how far past it the line is
// ordered); once released whether it has arrived, is overdue, or its purchase orders deliver it by when it is needed
function statusOf(
  dates: PurchaseScheduleDates,
  formatDate: (date: string) => string,
): { tone: ScheduleTone; status: string } {
  if (dates.released) {
    if (dates.fullyReceived) return { tone: 'good', status: 'Received' };
    if (dates.expectedDeliveryDate === null) return { tone: 'neutral', status: 'Released for ordering' };
    if (dates.today > dates.expectedDeliveryDate) {
      const overdue = days(dates.expectedDeliveryDate, dates.today);
      return { tone: 'warning', status: `Delivery overdue by ${pluralize('day', overdue, true)}` };
    }
    if (dates.neededBy === null || dates.expectedDeliveryDate <= dates.neededBy) {
      return { tone: 'good', status: 'Arrives on time' };
    }
    const late = days(dates.neededBy, dates.expectedDeliveryDate);
    return { tone: 'warning', status: `Arrives ${pluralize('day', late, true)} after needed` };
  }
  if (dates.neededBy === null) return { tone: 'neutral', status: 'No needed-by date' };
  if (!dates.allocated || dates.orderBy === null) {
    return { tone: 'neutral', status: 'Allocate to a supplier to see when to order' };
  }
  const orderBy = `Order by ${formatDate(dates.orderBy)}`;
  const left = days(dates.orderDay, dates.orderBy);
  if (dates.ordersToday) {
    if (left < 0) return { tone: 'warning', status: `${orderBy} · ${pluralize('day', -left, true)} overdue` };
    if (left === 0) return { tone: 'warning', status: 'Order by today' };
    return { tone: 'good', status: `${orderBy} · ${pluralize('day', left, true)} left` };
  }
  if (left < 0) return { tone: 'warning', status: `${orderBy} · ordered ${pluralize('day', -left, true)} late` };
  if (left === 0) return { tone: 'good', status: `${orderBy} · ordered on the day` };
  return { tone: 'good', status: `${orderBy} · ${pluralize('day', left, true)} to spare` };
}

// Today is marked where it tells the buyer something: while it is the order day (no order date set, not released), and
// once released until all of it has arrived. A set order date records when it was ordered, and a finished line needs no
// today
function showsToday(dates: PurchaseScheduleDates): boolean {
  return dates.released ? !dates.fullyReceived : dates.ordersToday;
}

// The line's dates on one track, earliest left: today where it matters, the order date (when one is set) and order-by
// date until it is released, then the expected delivery; the needed-by date throughout. Each date sits by its distance from the others; all on one day
// sit in the middle
export function purchaseScheduleOf(
  dates: PurchaseScheduleDates,
  formatDate: (date: string) => string,
): PurchaseSchedule {
  const marks: { kind: SchedulePointKind; date: string }[] = showsToday(dates)
    ? [{ kind: 'today', date: dates.today }]
    : [];
  if (!dates.released && !dates.ordersToday) marks.push({ kind: 'orderDay', date: dates.orderDay });
  if (dates.orderBy !== null) marks.push({ kind: 'orderBy', date: dates.orderBy });
  if (dates.neededBy !== null) marks.push({ kind: 'neededBy', date: dates.neededBy });
  if (dates.released && dates.expectedDeliveryDate !== null) {
    marks.push({ kind: 'expected', date: dates.expectedDeliveryDate });
  }
  const sorted = [...marks].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const first = sorted[0]?.date;
  const last = sorted[sorted.length - 1]?.date;
  const span = first && last ? days(first, last) : 0;
  const points = marks.map((mark) => ({
    ...mark,
    at: span === 0 || !first ? 0.5 : days(first, mark.date) / span,
  }));
  const at = (kind: SchedulePointKind) => points.find((point) => point.kind === kind)?.at;

  const segments: ScheduleSegment[] = [];
  const orderDayAt = at('orderDay') ?? (dates.released ? undefined : at('today'));
  const orderByAt = at('orderBy');
  const neededByAt = at('neededBy');
  const expectedAt = at('expected');
  if (orderDayAt !== undefined && orderByAt !== undefined) {
    segments.push(
      orderDayAt <= orderByAt
        ? { from: orderDayAt, to: orderByAt, kind: 'toOrder' }
        : { from: orderByAt, to: orderDayAt, kind: 'lateToOrder' },
    );
  }
  if (orderByAt !== undefined && neededByAt !== undefined && orderByAt < neededByAt) {
    segments.push({ from: orderByAt, to: neededByAt, kind: 'leadTime' });
  }
  if (neededByAt !== undefined && expectedAt !== undefined && expectedAt > neededByAt) {
    segments.push({ from: neededByAt, to: expectedAt, kind: 'lateArrival' });
  }
  return { ...statusOf(dates, formatDate), points, segments };
}

// A supplier's lead time in words
export function leadTimeText(leadTimeDays: number | null): string {
  return leadTimeDays === null ? 'no lead time set' : `${pluralize('day', leadTimeDays, true)} lead time`;
}

// The latest day to order from a supplier so it arrives when needed: the needed-by date less its lead time in calendar
// days, as the server works it out; a supplier with no lead time set delivers the day it is ordered
export function orderByFor(neededBy: string, leadTimeDays: number | null): string {
  return formatISO(subDays(parseISO(neededBy), leadTimeDays ?? 0), { representation: 'date' });
}
