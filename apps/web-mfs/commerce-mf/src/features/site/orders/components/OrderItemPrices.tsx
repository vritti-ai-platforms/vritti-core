import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { PriceSteps } from '@/components/prices/PriceSteps';
import type { OrderItemData } from '@/schemas/orders';
import { OrderAmount } from './OrderAmount';

interface OrderItemPricesProps {
  line: OrderItemData;
  currencyCode: CurrencyCode;
}

// How a line's price was worked out when the order was placed: every step of the pricing scheme with what it was
// taken of and what it came to, then the line's value before tax, its tax and what is charged
export const OrderItemPrices = ({ line, currencyCode }: OrderItemPricesProps) => {
  const amount = (minor: string) => <OrderAmount minor={minor} currencyCode={currencyCode} />;

  return (
    <div className="flex flex-col gap-3">
      <PriceSteps steps={line.prices} currencyCode={currencyCode} />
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
