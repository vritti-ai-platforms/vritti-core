import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { QuotationDetailPage } from './QuotationDetailPage';
import { QuotationDetailPageSkeleton } from './QuotationDetailPageSkeleton';
import { QuotationsPage } from './QuotationsPage';

const routes: RouteObject[] = [
  { index: true, element: <QuotationsPage /> },
  {
    path: ':quotationSlug',
    // The gate sits outside the boundary so a denied user never mounts the page and never fires its suspense query
    element: (
      <PermissionGate
        permission={PO_QUOTATIONS.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<QuotationDetailPageSkeleton />}>
          <QuotationDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
