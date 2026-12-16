import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { StockTransferOverview } from '@/components/stock-transfers/StockTransferOverview';
import { StockTransferReceiptsTable } from '@/components/stock-transfers/StockTransferReceiptsTable';
import { useStockTransfer, useStockTransferCounts } from '@/hooks/site/stock-transfers';
import { useSiteId } from '@/hooks/site/useSiteId';
import { StockTransferStatusValues, stockTransferStatusConfig } from '@/schemas/stock-transfers';
import { binding } from './binding';
import { StockTransferDangerZone } from './StockTransferDangerZone';
import { StockTransferHeaderActions } from './StockTransferHeaderActions';
import { IssuesTab } from './tabs/IssuesTab';
import { ItemsTab } from './tabs/ItemsTab';

// `…/stock-transfers/:transferSlug` — one transfer as the site sees it: the receiving site changes, requests, receives,
// writes off and cancels it; the supplying site issues against it
export const StockTransferDetailPage = () => {
  const { id } = useSlugParams('transferSlug');
  const siteId = useSiteId();
  const { data: transfer } = useStockTransfer(id);
  const { data: counts, isLoading: countsLoading } = useStockTransferCounts(transfer.id);
  const receiving = transfer.receivingSite.id === siteId;
  const status = stockTransferStatusConfig[transfer.status];
  const closed =
    transfer.status === StockTransferStatusValues.COMPLETED || transfer.status === StockTransferStatusValues.CANCELLED;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={transfer.transferNumber}
        titleSlot={<Badge variant={status.variant}>{status.label}</Badge>}
        description={`${transfer.supplyingSite.name} → ${transfer.receivingSite.name} · ${transfer.purchasingOrganization.name}`}
        actions={<StockTransferHeaderActions transfer={transfer} receiving={receiving} />}
      />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: SITE_STOCK_TRANSFERS.view,
            content: <StockTransferOverview transfer={transfer} />,
          },
          {
            value: 'items',
            label: 'Items',
            count: counts?.items,
            countLoading: countsLoading,
            permission: SITE_STOCK_TRANSFERS.view,
            content: <ItemsTab transfer={transfer} receiving={receiving} />,
          },
          {
            value: 'issues',
            label: 'Issues',
            count: counts?.issues,
            countLoading: countsLoading,
            permission: SITE_STOCK_TRANSFERS.view,
            content: <IssuesTab transfer={transfer} receiving={receiving} />,
          },
          {
            value: 'receipts',
            label: 'Receipts',
            count: counts?.receipts,
            countLoading: countsLoading,
            permission: SITE_STOCK_TRANSFERS.view,
            content: <StockTransferReceiptsTable binding={binding} transferId={transfer.id} />,
          },
        ]}
      />

      {receiving && !closed && <StockTransferDangerZone transfer={transfer} />}
    </div>
  );
};
