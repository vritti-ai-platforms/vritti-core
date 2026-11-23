import { Badge } from '@vritti/quantum-ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PurchaseOrderStatusBadge } from '@/components/purchase-orders/PurchaseOrderStatusBadge';
import type { PurchaseSupplierSummary } from '@/schemas/purchases';
import { workspaceBase } from '@/utils/workspace';
import { purchaseOrderPath } from '../../documentPaths';
import { SupplierProgressBars } from './SupplierProgressBars';

// One supplier of the purchase: what it sources, the POs its allocations are on, each opening its page, and how much of
// what it was allocated is ordered, received and invoiced
export const PurchaseSupplierCard: React.FC<{ supplier: PurchaseSupplierSummary }> = ({ supplier }) => {
  const fmt = useFormatters();
  const { pathname } = useLocation();
  const workspace = workspaceBase(pathname);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{supplier.supplierName}</CardTitle>
        <CardDescription>
          {[
            pluralize('item', supplier.itemCount, true),
            `${fmt.currency(supplier.sourcedTotal).primary} sourced`,
            supplier.hasUnpricedAllocations && 'some lines priced on the supplier invoice',
            supplier.onDraftPrimaryQty > 0 && `${fmt.number(supplier.onDraftPrimaryQty).primary} on draft POs`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {supplier.purchaseOrders.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            {supplier.purchaseOrders.map((order) => (
              <span key={order.id} className="flex items-center gap-1.5">
                <Badge variant="outline" asChild>
                  <Link to={purchaseOrderPath(workspace, order)}>{order.poNumber}</Link>
                </Badge>
                <PurchaseOrderStatusBadge status={order.status} />
              </span>
            ))}
          </div>
        ) : (
          <Typography variant="caption" intent="muted">
            Not on a purchase order yet — release its items to order them.
          </Typography>
        )}
        <SupplierProgressBars supplier={supplier} />
      </CardContent>
    </Card>
  );
};
