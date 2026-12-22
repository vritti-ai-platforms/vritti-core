import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { ReceivingActions } from '@/components/purchases/ReceivingActions';
import { binding } from './binding';
import { SitePurchasesTab } from './SitePurchasesTab';

// `…/purchases` at a site — the purchases the site raises for the purchasing organization to buy, and those raised for
// it; the header receives what was released and enters its invoices
export const SitePurchasesPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Purchases"
      description="Raise what the site needs, follow what is bought for it, receive the goods and enter their invoices"
      actions={<ReceivingActions binding={binding} />}
    />
    <SitePurchasesTab />
  </div>
);
