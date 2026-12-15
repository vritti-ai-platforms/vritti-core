import { SITE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { SalesInvoiceDetailPage } from './SalesInvoiceDetailPage';
import { SalesInvoiceDetailPageSkeleton } from './SalesInvoiceDetailPageSkeleton';
import { SalesInvoicesPage } from './SalesInvoicesPage';

const routes: RouteObject[] = [
  { index: true, element: <SalesInvoicesPage /> },
  {
    path: ':invoiceSlug',
    element: (
      // The gate sits outside the boundary so a denied user never fires the invoice's suspense query
      <PermissionGate
        permission={SITE_SALES_INVOICES.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<SalesInvoiceDetailPageSkeleton />}>
          <SalesInvoiceDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
