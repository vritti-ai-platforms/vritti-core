import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { StockTransferDetailPageSkeleton } from '@/components/stock-transfers/StockTransferDetailPageSkeleton';
import { StockTransferDetailPage } from './StockTransferDetailPage';
import { StockTransfersPage } from './StockTransfersPage';

const routes: RouteObject[] = [
  { index: true, element: <StockTransfersPage /> },
  {
    path: ':transferSlug',
    element: (
      // The gate sits outside the boundary so a denied user never fires the transfer's suspense query
      <PermissionGate
        permission={SITE_STOCK_TRANSFERS.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<StockTransferDetailPageSkeleton />}>
          <StockTransferDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
