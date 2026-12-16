import { LE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { SalesInvoiceDetailSkeleton } from '@/components/sales-invoices/SalesInvoiceDetailSkeleton';
import { LeSalesInvoiceDetailPage } from './LeSalesInvoiceDetailPage';
import { LeSalesInvoicesPage } from './LeSalesInvoicesPage';

const routes: RouteObject[] = [
  { index: true, element: <LeSalesInvoicesPage /> },
  {
    path: ':invoiceSlug',
    element: (
      // The gate sits outside the boundary so a denied user never fires the invoice's suspense query
      <PermissionGate
        permission={LE_SALES_INVOICES.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<SalesInvoiceDetailSkeleton />}>
          <LeSalesInvoiceDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
