import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { Badge } from '@vritti/quantum-ui/Badge';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { useNavigate } from 'react-router-dom';
import { useCart, useCartCounts, useCartLines, useDeleteCart } from '@/hooks/sales-org/carts';
import { ItemsTab } from './tabs/ItemsTab';
import { OverviewTab } from './tabs/OverviewTab';

// One customer's cart in one channel of the sales organization
export const CartDetailPage = () => {
  const { id } = useSlugParams('cartSlug');
  const navigate = useNavigate();
  const fmt = useFormatters();

  const { data: cart } = useCart(id);
  const { data: lines } = useCartLines(id);
  const { data: counts, isLoading: countsLoading } = useCartCounts(id);
  const deleteMutation = useDeleteCart();

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title={cart.partyName}
        titleSlot={
          cart.checkoutStartedAt ? (
            <Badge variant="warning">Checking out</Badge>
          ) : (
            <Badge variant="secondary">Open</Badge>
          )
        }
        description={`${cart.distributionChannelName} · ${pluralize('item', lines.items.length, true)} · ${fmt.currency(lines.subtotal).primary}`}
      />

      <Tabs
        tabs={[
          { value: 'overview', label: 'Overview', content: <OverviewTab cart={cart} lines={lines} /> },
          {
            value: 'items',
            label: 'Items',
            count: counts?.itemCount,
            countLoading: countsLoading,
            permission: SO_CARTS.view,
            content: <ItemsTab cartId={id} />,
          },
        ]}
      />

      <DangerZone
        title="Close this cart"
        description="Its items go with it. A cart that has been paid for is kept as an order."
        buttonText="Close Cart"
        permission={SO_CARTS.delete}
        confirm={{
          title: `Close ${cart.partyName}'s cart?`,
          description: `${pluralize('item', lines.items.length, true)} will be removed with it. This cannot be undone.`,
          confirmLabel: 'Close Cart',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(id, { onSuccess: () => navigate('..') })}
        disabled={!!cart.checkoutStartedAt}
        warning="This cart is in the middle of checkout. Let the payment finish first."
        showWarning={!!cart.checkoutStartedAt}
      />
    </div>
  );
};
