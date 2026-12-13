import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { StockAdjustmentDetailPage } from './StockAdjustmentDetailPage';
import { StockAdjustmentDetailPageSkeleton } from './StockAdjustmentDetailPageSkeleton';
import { StockAdjustmentsPage } from './StockAdjustmentsPage';

const routes: RouteObject[] = [
  { index: true, element: <StockAdjustmentsPage /> },
  {
    path: ':adjustmentSlug',
    element: (
      // The gate sits outside the boundary so a denied user never fires the adjustment's suspense query
      <PermissionGate
        permission={SITE_STOCK_ADJUSTMENTS.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<StockAdjustmentDetailPageSkeleton />}>
          <StockAdjustmentDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
