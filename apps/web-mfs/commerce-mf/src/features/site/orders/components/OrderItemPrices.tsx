import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { OrderItemData, OrderItemPriceData } from '@/schemas/orders';
import { OrderAmount } from './OrderAmount';

interface OrderItemPricesProps {
  line: OrderItemData;
  currencyCode: CurrencyCode;
}

// Why a step is shown without being part of the line's value
function standingOf(price: OrderItemPriceData): string | undefined {
  if (price.isReplaced) return 'Replaced';
  if (price.isExcluded) return 'Left out';
  if (price.isStatistical) return 'For information';
  return undefined;
}

// How a line's price was worked out when the order was placed: every step of the pricing scheme with what it was
// taken of and what it came to, then the line's value before tax, its tax and what is charged
export const OrderItemPrices = ({ line, currencyCode }: OrderItemPricesProps) => {
  const fmt = useFormatters();
  const amount = (minor: string) => <OrderAmount minor={minor} currencyCode={currencyCode} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="divide-y rounded-lg border">
        {line.prices.map((price) => {
          const standing = standingOf(price);
          const isSubtotal = price.kind === 'SUBTOTAL';
          return (
            <div
              key={`${price.stepNumber}-${price.name}`}
              className={cn('flex items-center justify-between gap-3 px-3 py-2 text-sm', isSubtotal && 'bg-muted/40')}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={cn(isSubtotal && 'font-medium', standing && 'text-muted-foreground')}>
                    {price.name}
                  </span>
                  {price.isTax && <Badge variant="outline">Tax</Badge>}
                  {standing && <Badge variant="secondary">{standing}</Badge>}
                </div>
                {price.percent !== null && price.basis !== null && (
                  <p className="text-muted-foreground text-xs">
                    {fmt.number(price.percent).primary}% of {amount(price.basis)}
                  </p>
                )}
              </div>
              <span className={cn('shrink-0 font-mono', standing && 'text-muted-foreground line-through')}>
                {amount(price.value)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Before tax</span>
          <span className="font-mono">{amount(line.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tax</span>
          <span className="font-mono">{amount(line.taxAmount)}</span>
        </div>
        <div className="flex justify-between font-medium">
          <span>Total</span>
          <span className="font-mono">{amount(line.total)}</span>
        </div>
      </div>
    </div>
  );
};
