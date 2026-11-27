import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { SupplierBillingDetailSkeleton } from '@/components/supplier-billing/SupplierBillingDetailSkeleton';
import { SupplierBillingDetailPage } from './SupplierBillingDetailPage';
import { SupplierBillingListPage } from './SupplierBillingListPage';

const routes: RouteObject[] = [
  { index: true, element: <SupplierBillingListPage /> },
  {
    path: ':invoiceSlug',
    element: (
      <Suspense fallback={<SupplierBillingDetailSkeleton />}>
        <SupplierBillingDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
