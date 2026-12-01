import { Empty } from '@vritti/quantum-ui/Empty';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { PackageCheck } from 'lucide-react';
import { ReceivingActions } from '@/components/purchases/ReceivingActions';
import { binding } from './binding';

// `…/purchases` at a site — the purchasing organization buys; the site receives what it released and enters its invoices
export const ReceivingPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Receiving"
      description="Receive goods the purchasing organization ordered for this site, and enter their invoices"
      actions={<ReceivingActions binding={binding} />}
    />
    <Empty
      icon={<PackageCheck />}
      title="Receive against released items"
      description="Pick Direct Receipt for goods delivered without an order here, or Receive with Invoice when the invoice comes with them. Purchase orders are received from Purchase Orders."
    />
  </div>
);
