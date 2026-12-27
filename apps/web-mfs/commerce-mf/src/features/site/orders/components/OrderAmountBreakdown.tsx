import type { OrderData } from '@/schemas/orders';
import { rateOfRatio } from '@/utils/exchangeRatio';
import { OrderAmount } from './OrderAmount';

interface OrderAmountBreakdownProps {
  order: OrderData;
}

// How the order's total is made up: its items, their tax, the charges and the discount
export const OrderAmountBreakdown = ({ order }: OrderAmountBreakdownProps) => (
  <div className="space-y-2 text-sm">
    <div className="flex justify-between">
      <span className="text-muted-foreground">Subtotal</span>
      <span className="font-mono">
        <OrderAmount minor={order.subtotal} currencyCode={order.currencyCode} />
      </span>
    </div>
    <div className="flex justify-between">
      <span className="text-muted-foreground">Tax</span>
      <span className="font-mono">
        <OrderAmount minor={order.taxAmount} currencyCode={order.currencyCode} />
      </span>
    </div>
    {BigInt(order.serviceCharge) > 0n && (
      <div className="flex justify-between">
        <span className="text-muted-foreground">Service Charge</span>
        <span className="font-mono">
          <OrderAmount minor={order.serviceCharge} currencyCode={order.currencyCode} />
        </span>
      </div>
    )}
    {BigInt(order.deliveryCharge) > 0n && (
      <div className="flex justify-between">
        <span className="text-muted-foreground">Delivery Charge</span>
        <span className="font-mono">
          <OrderAmount minor={order.deliveryCharge} currencyCode={order.currencyCode} />
        </span>
      </div>
    )}
    {BigInt(order.discountAmount) > 0n && (
      <div className="flex justify-between">
        <span className="text-muted-foreground">Discount</span>
        <span className="font-mono text-success-ink">
          -<OrderAmount minor={order.discountAmount} currencyCode={order.currencyCode} />
        </span>
      </div>
    )}
    <div className="flex justify-between border-t pt-2 font-medium">
      <span>Total</span>
      <span className="font-mono">
        <OrderAmount minor={order.totalAmount} currencyCode={order.currencyCode} />
      </span>
    </div>
    {order.exchangeRate.fromUnits !== order.exchangeRate.toUnits && (
      <div className="flex justify-between text-muted-foreground">
        <span>Exchange Rate</span>
        <span className="font-mono">
          1 {order.currencyCode} = {rateOfRatio(order.exchangeRate)}
        </span>
      </div>
    )}
  </div>
);
