import { useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import type React from 'react';
import type { PurchasesBinding } from './bindings';
import { PurchaseDangerZone } from './PurchaseDangerZone';
import { PurchaseDetailActions } from './PurchaseDetailActions';
import { PurchaseDetailTabs } from './PurchaseDetailTabs';
import { PurchaseProgressBadge } from './PurchaseProgressBadge';
import { PurchaseStatusBadge } from './PurchaseStatusBadge';

interface PurchaseDetailProps {
  binding: PurchasesBinding;
}

// `…/purchases/<number~id>/<tab>` — a purchase's header with when and by whom it was raised, its progress, status and
// actions, then its tabs and its danger zone
export const PurchaseDetail: React.FC<PurchaseDetailProps> = ({ binding }) => {
  const fmt = useFormatters();
  const { id } = useSlugParams('purchaseSlug');
  const { data: purchase } = binding.usePurchase(id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={purchase.purchaseNumber}
        titleSlot={
          <div className="flex items-center gap-2">
            <PurchaseProgressBadge binding={binding} purchaseId={purchase.id} />
            <PurchaseStatusBadge
              purchase={purchase}
              tip={purchase.cancelReason && `Cancelled: “${purchase.cancelReason}”`}
            />
          </div>
        }
        description={`Created ${fmt.date(purchase.createdAt).primary} · Raised by ${
          purchase.raisedBySite ? purchase.raisedBySite.name : 'the purchasing organization'
        }`}
        actions={<PurchaseDetailActions binding={binding} purchase={purchase} />}
      />

      <PurchaseDetailTabs binding={binding} purchase={purchase} />

      <PurchaseDangerZone binding={binding} purchase={purchase} />
    </div>
  );
};
