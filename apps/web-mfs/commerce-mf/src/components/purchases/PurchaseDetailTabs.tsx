import { ActivityTab } from '@vritti/platform-ui';
import { type TabItem, Tabs } from '@vritti/quantum-ui/Tabs';
import type React from 'react';
import { purchaseActivityEntry } from '@/components/activity/entries';
import type { PurchaseCounts, PurchaseDetail } from '@/schemas/purchases';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from './bindings';
import { PurchaseDocumentsTab } from './tabs/documents/PurchaseDocumentsTab';
import { PurchaseItemsTab } from './tabs/items/PurchaseItemsTab';
import { PurchaseOverviewTab } from './tabs/PurchaseOverviewTab';
import { PurchaseComparisonTab } from './tabs/quotations/PurchaseComparisonTab';
import { PurchaseQuotationsTab } from './tabs/quotations/PurchaseQuotationsTab';

interface PurchaseDetailTabsProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

// The tabs only the workspace that buys the purchase has: quotations compared item by item, once it requires or has any
function quotationTabs(
  binding: ProcessingPurchasesBinding,
  purchase: PurchaseDetail,
  counts: PurchaseCounts | undefined,
  countsLoading: boolean,
): TabItem[] {
  const { permissions } = binding.processing;
  // Quotations matter once the purchase requires them, which is also where they are requested, or while it still has some
  const showsQuotations = purchase.quotationsRequired || (counts?.quotationCount ?? 0) > 0;
  if (!showsQuotations) return [];
  return [
    {
      value: 'quotations',
      label: 'Quotations',
      count: counts?.quotationCount,
      countLoading: countsLoading,
      permission: permissions.quotations.view,
      content: <PurchaseQuotationsTab binding={binding} purchase={purchase} />,
    },
    {
      value: 'comparison',
      label: 'Comparison',
      permission: permissions.quotations.view,
      content: <PurchaseComparisonTab binding={binding} purchase={purchase} />,
    },
  ];
}

// A purchase's tabs, each listing tab with how many it holds: an overview of where it stands, its items, the quotations
// of the workspace that buys it, its suppliers' documents and what was done to it
export const PurchaseDetailTabs: React.FC<PurchaseDetailTabsProps> = ({ binding, purchase }) => {
  const { permissions } = binding;
  const { data: counts, isLoading: countsLoading } = binding.usePurchaseCounts(purchase.id);

  return (
    <Tabs
      routeParam="tab"
      tabs={[
        {
          value: 'overview',
          label: 'Overview',
          content: <PurchaseOverviewTab binding={binding} purchase={purchase} />,
        },
        {
          value: 'items',
          label: 'Items',
          count: counts?.itemCount,
          countLoading: countsLoading,
          permission: permissions.view,
          content: <PurchaseItemsTab binding={binding} purchase={purchase} />,
        },
        ...(isProcessing(binding) ? quotationTabs(binding, purchase, counts, countsLoading) : []),
        {
          value: 'documents',
          label: 'Documents',
          permission: permissions.view,
          content: <PurchaseDocumentsTab binding={binding} purchase={purchase} />,
        },
        {
          value: 'activity',
          label: 'Activity',
          permission: permissions.activity.view,
          content: (
            <ActivityTab
              feedPath={`${binding.purchasePath(purchase.id)}/activities`}
              slug={binding.purchaseTableSlug(purchase.id, 'activity')}
              queryKey={binding.purchaseTableKeys.activity(purchase.id)}
              entryOf={purchaseActivityEntry}
              emptyDescription="Changes to this purchase show here."
            />
          ),
        },
      ]}
    />
  );
};
