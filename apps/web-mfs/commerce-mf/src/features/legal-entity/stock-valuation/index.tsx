import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { StockValuationPage } from './StockValuationPage';
import { ValuationRunDetailPage } from './ValuationRunDetailPage';
import { ValuationRunDetailSkeleton } from './ValuationRunDetailSkeleton';

const routes: RouteObject[] = [
  { index: true, element: <StockValuationPage /> },
  {
    path: 'runs/:runSlug',
    element: (
      // The gate sits outside the boundary so a denied user never fires the run's suspense query
      <PermissionGate
        permission={LE_STOCK_VALUATION.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<ValuationRunDetailSkeleton />}>
          <ValuationRunDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
