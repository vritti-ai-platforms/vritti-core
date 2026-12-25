import { Badge } from '@vritti/quantum-ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import type React from 'react';
import type { CartData, CartLinesData } from '@/schemas/carts';

interface OverviewTabProps {
  cart: CartData;
  lines: CartLinesData;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ cart, lines }) => {
  const unavailable = lines.items.filter((line) => !line.isAvailable).length;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Cart</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <DetailField label="Customer" type="string" value={cart.partyName} />
          <DetailField label="Channel" type="string" value={cart.distributionChannelName} />
          <DetailField label="Chosen Store" type="string" value={cart.selectedSiteName} />
          <DetailField label="Opened" type="dateTime" value={cart.createdAt} />
          <DetailField label="Last Changed" type="dateTime" value={cart.updatedAt} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Checkout</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <DetailField
            label="Status"
            type="string"
            value={
              cart.checkoutStartedAt ? (
                <Badge variant="warning">In progress</Badge>
              ) : (
                <Badge variant="secondary">Not started</Badge>
              )
            }
          />
          <DetailField label="Started" type="dateTime" value={cart.checkoutStartedAt} />
          <DetailField label="Units" type="number" value={lines.itemCount} />
          <DetailField label="Subtotal" type="currency" value={lines.subtotal} />
          <DetailField label="Items That Can't Be Bought" type="number" value={unavailable} />
        </CardContent>
      </Card>
    </div>
  );
};
