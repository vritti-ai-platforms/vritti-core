import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { IssuesIndicator } from '@vritti/quantum-ui/IssuesIndicator';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { type TabItem, Tabs } from '@vritti/quantum-ui/Tabs';
import { Pencil } from 'lucide-react';
import type React from 'react';
import { StockStatusBadge } from '@/components/inventory-items/StockStatusBadge';
import {
  PurchaseActionValues,
  type PurchaseDetail,
  PurchaseItemProblemCodeValues,
  type PurchaseItemView as PurchaseItemViewData,
} from '@/schemas/purchases';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from '../bindings';
import { EditPurchaseItemDialog } from '../forms/EditPurchaseItemDialog';
import { PurchaseStatusBadge } from '../PurchaseStatusBadge';
import { purchaseItemIssues } from '../purchaseItemIssues';
import { allocationLockTip, buyingTip, purchaseChangeTip } from '../purchaseState';
import { PurchaseItemAllocationsTab } from './PurchaseItemAllocationsTab';
import { PurchaseItemDangerZone } from './PurchaseItemDangerZone';
import { PurchaseItemDocumentsTab } from './PurchaseItemDocumentsTab';
import { PurchaseItemOverviewTab } from './PurchaseItemOverviewTab';
import { PurchaseItemQuotesTab } from './PurchaseItemQuotesTab';

interface PurchaseItemViewProps {
  binding: PurchasesBinding;
}

interface PurchaseItemPartProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemViewData;
}

// The item's stock status at the purchase's site, once loaded and while the site carries it
const PurchaseItemStockBadge: React.FC<PurchaseItemPartProps> = ({ binding, purchase, item }) => {
  const { data: siteStock } = binding.usePurchaseItemSiteStock(purchase.id, item.id);
  return siteStock ? <StockStatusBadge status={siteStock.stockStatus} /> : null;
};

// The item's tabs: an overview, its allocations and documents — and its quotes for the workspace that buys it — each
// listing tab with how many it holds when counted
const PurchaseItemTabs: React.FC<PurchaseItemPartProps> = ({ binding, purchase, item }) => {
  const { permissions } = binding;
  const { data: counts, isLoading: countsLoading } = binding.usePurchaseItemCounts(purchase.id, item.id);
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const blocked = item.problems.find((problem) => problem.code === PurchaseItemProblemCodeValues.PURCHASING_BLOCKED);
  const isOpenForAllocation = actions.availableActions.includes(PurchaseActionValues.EDIT_ALLOCATIONS);
  const isReleased = item.releasedAt !== null;
  const canAllocate = isOpenForAllocation && !isReleased && blocked === undefined;
  const allocateTip = !isOpenForAllocation
    ? buyingTip(purchase)
    : isReleased
      ? allocationLockTip(purchase)
      : (blocked?.detail ?? '');
  const tabProps = { binding, purchase, item };

  // Quotes matter once the purchase requires them, or while the item still has some
  const quotesTabs = (processing: ProcessingPurchasesBinding): TabItem[] =>
    purchase.quotationsRequired || (counts?.quoteCount ?? 0) > 0
      ? [
          {
            value: 'quotes',
            label: 'Quotes',
            count: counts?.quoteCount,
            countLoading: countsLoading,
            permission: processing.processing.permissions.quotations.view,
            content: (
              <PurchaseItemQuotesTab
                binding={processing}
                purchase={purchase}
                item={item}
                canAllocate={canAllocate}
                allocateTip={allocateTip}
              />
            ),
          },
        ]
      : [];

  return (
    <Tabs
      tabs={[
        {
          value: 'overview',
          label: 'Overview',
          permission: permissions.view,
          content: <PurchaseItemOverviewTab {...tabProps} />,
        },
        {
          value: 'allocations',
          label: 'Allocations',
          count: counts?.allocationCount,
          countLoading: countsLoading,
          permission: permissions.view,
          content: <PurchaseItemAllocationsTab {...tabProps} canAllocate={canAllocate} allocateTip={allocateTip} />,
        },
        ...(isProcessing(binding) ? quotesTabs(binding) : []),
        {
          value: 'documents',
          label: 'Documents',
          count: counts?.documentCount,
          countLoading: countsLoading,
          permission: permissions.view,
          content: <PurchaseItemDocumentsTab {...tabProps} />,
        },
      ]}
    />
  );
};

// `…/purchases/<number~id>/items/<name~id>/<tab>` — one purchase item: its header with what stops it being bought, an
// overview of how far it has got, its stock at the purchase's site and what it is, then its allocations, quotes (for the
// workspace that buys it) and documents a table each, and removing it from the purchase below the tabs
export const PurchaseItemView: React.FC<PurchaseItemViewProps> = ({ binding }) => {
  const fmt = useFormatters();
  const { purchaseSlug, itemSlug } = useSlugParams('purchaseSlug', 'itemSlug');
  const { data: purchase } = binding.usePurchase(purchaseSlug.id);
  const { data: item } = binding.usePurchaseItem(purchase.id, itemSlug.id);
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const editDialog = useDialog();

  const blocked = item.problems.find((problem) => problem.code === PurchaseItemProblemCodeValues.PURCHASING_BLOCKED);
  const isReleased = item.releasedAt !== null;
  const canEditItems = actions.availableActions.includes(PurchaseActionValues.EDIT_ITEMS);
  // A site changes its item until the purchasing organization starts buying it
  const buyingStarted = !isProcessing(binding) && (item.allocatedPrimaryQty > 0 || isReleased);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={item.inventoryItemName}
        titleSlot={
          <div className="flex items-center gap-2">
            <IssuesIndicator issues={purchaseItemIssues(item.problems)} title={item.inventoryItemName} />
            <PurchaseItemStockBadge binding={binding} purchase={purchase} item={item} />
            {isReleased ? (
              <Badge variant="info">Released</Badge>
            ) : (
              item.releasedPrimaryQty > 0 && (
                <Badge variant="secondary">
                  {`${fmt.quantity(item.display.releasedPrimaryQty).primary} of ${fmt.quantity(item.display.primaryQty).primary} released`}
                </Badge>
              )
            )}
            <PurchaseStatusBadge purchase={purchase} />
          </div>
        }
        description={[
          purchase.purchaseNumber,
          item.siteName,
          item.neededBy && `Needed by ${fmt.date(item.neededBy).primary}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={binding.itemPermissions.edit}
            startAdornment={<Pencil className="size-4" />}
            onClick={editDialog.open}
            disabled={!canEditItems || buyingStarted}
            disabledTip={
              canEditItems
                ? 'The purchasing organization has started buying it; only it can change it now.'
                : purchaseChangeTip(binding, purchase)
            }
          >
            Edit
          </Button>
        }
      />

      {blocked && (
        <Alert
          variant="warning"
          title={blocked.detail}
          description="Goods already ordered still arrive and are invoiced. It can't be allocated further, and it can't be released or ordered until its allocations are removed."
        />
      )}

      <PurchaseItemTabs binding={binding} purchase={purchase} item={item} />

      <PurchaseItemDangerZone binding={binding} purchase={purchase} item={item} />

      <Dialog
        handle={editDialog}
        icon={Pencil}
        title="Edit Item"
        description={`Change how much ${item.inventoryItemName} the purchase needs.`}
        content={(close) => (
          <EditPurchaseItemDialog
            binding={binding}
            purchase={purchase}
            item={item}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
