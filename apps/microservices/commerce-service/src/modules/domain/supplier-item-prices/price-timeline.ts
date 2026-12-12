import { addDays, formatISO, parseISO, subDays } from 'date-fns';

// A price on a line's timeline: its period and how specific it is (lower wins) where it overlaps another
export type RankedPeriod = { id: string; validFrom: string; validTo: string | null; rank: number };

// A stretch of days one price is in force for, after the more specific ones have taken their days
export type PriceSpan = { priceId: string; from: string; to: string | null };

const dayAfter = (day: string) => formatISO(addDays(parseISO(day), 1), { representation: 'date' });
const dayBefore = (day: string) => formatISO(subDays(parseISO(day), 1), { representation: 'date' });

// Whether a price covers a day
function covers(price: RankedPeriod, day: string): boolean {
  return price.validFrom <= day && (price.validTo === null || price.validTo >= day);
}

// The price in force on each day — the most specific covering it, the later start between equals — as spans of days;
// days no price covers are left out
export function mostSpecificSpans(prices: RankedPeriod[]): PriceSpan[] {
  const cuts = [
    ...new Set(prices.flatMap((price) => [price.validFrom, ...(price.validTo ? [dayAfter(price.validTo)] : [])])),
  ].sort();
  const spans: PriceSpan[] = [];
  cuts.forEach((from, index) => {
    const next = cuts[index + 1];
    const [winner] = prices
      .filter((price) => covers(price, from))
      .sort((a, b) => a.rank - b.rank || b.validFrom.localeCompare(a.validFrom));
    if (!winner) return;
    const to = next ? dayBefore(next) : null;
    const last = spans.at(-1);
    if (last && last.priceId === winner.id && last.to !== null && dayAfter(last.to) === from) last.to = to;
    else spans.push({ priceId: winner.id, from, to });
  });
  return spans;
}
