import type { useFormatters } from '@vritti/quantum-ui/hooks';
import { formatCurrency, majorToMinor } from '@vritti/quantum-ui/money';
import type { TimelineSegment } from '@vritti/quantum-ui/Timeline';
import { PRICE_SOURCE_LABELS, type PriceTimelineSpan } from '@/schemas/suppliers';
import { schemeLabel } from '@/utils/supplierPrice';

type Formatters = ReturnType<typeof useFormatters>;

// Whether a span is in force on a day
function holdsOn(span: PriceTimelineSpan, day: string): boolean {
  return span.from <= day && (span.to === null || span.to >= day);
}

// A price line's spans as timeline bars: each labelled with its price, the one in force on the as-of day stronger, and
// the price's own period, level, scheme and source in its tooltip
export function toPriceSegments(spans: PriceTimelineSpan[], asOf: string, fmt: Formatters): TimelineSegment[] {
  return spans.map((span) => {
    const { currency, value } = span.unitPrice;
    const price = formatCurrency(majorToMinor(value, currency), currency);
    const scheme = schemeLabel(span);
    return {
      id: `${span.priceId}:${span.from}`,
      from: span.from,
      to: span.to,
      label: price,
      tone: holdsOn(span, asOf) ? 'primary' : 'primary-muted',
      tooltip: (
        <div className="space-y-0.5">
          <div className="font-medium">{price}</div>
          {span.contentPrice && (
            <div>
              {fmt.currency(span.contentPrice.unitPrice).primary} per {span.contentPrice.uomSymbol}
            </div>
          )}
          <div>
            {fmt.date(span.validFrom).primary} – {span.validTo ? fmt.date(span.validTo).primary : 'no end'}
          </div>
          <div className="text-muted-foreground">
            {span.isSiteOwn ? "This site's own price" : 'Price for every site'}
            {span.isMrpOwn ? ' · for this MRP' : ' · for any MRP'}
          </div>
          {scheme && <div className="text-muted-foreground">{scheme}</div>}
          <div className="text-muted-foreground">{PRICE_SOURCE_LABELS[span.source]}</div>
        </div>
      ),
    };
  });
}
