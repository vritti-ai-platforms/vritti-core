import { SITE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { CustomerBillingDetailSkeleton } from '@/components/customer-billing/CustomerBillingDetailSkeleton';
import { CustomerBillingDetailPage } from './CustomerBillingDetailPage';
import { CustomerBillingPage } from './CustomerBillingPage';

const routes: RouteObject[] = [
  { index: true, element: <CustomerBillingPage /> },
  {
    path: ':invoiceSlug',
    element: (
      // The gate sits outside the boundary so a denied user never fires the invoice's suspense query
      <PermissionGate
        permission={SITE_CUSTOMER_BILLING.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<CustomerBillingDetailSkeleton />}>
          <CustomerBillingDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
