import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { PackageCheck } from 'lucide-react';
import { ReceivingActions } from '@/components/purchases/ReceivingActions';
import { binding } from './binding';
import { SitePurchasesTab } from './SitePurchasesTab';

// `…/purchases` at a site — the purchases the site raises for the purchasing organization to buy, and those raised for
// it; the site receives what was released and enters its invoices
export const SitePurchasesPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Purchases"
      description="Raise what the site needs, follow what is bought for it, receive the goods and enter their invoices"
      actions={<ReceivingActions binding={binding} />}
    />
    <Tabs
      tabs={[
        {
          value: 'purchases',
          label: 'Purchases',
          permission: SITE_PURCHASES.view,
          content: <SitePurchasesTab />,
        },
        {
          value: 'receiving',
          label: 'Receiving',
          content: (
            <Empty
              icon={<PackageCheck />}
              title="Receive against released items"
              description="Pick Direct Receipt for goods delivered without an order here, or Receive with Invoice when the invoice comes with them. Purchase orders are received from Purchase Orders."
            />
          ),
        },
      ]}
    />
  </div>
);
