import { Suspense } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { SupplierDetailPage } from './SupplierDetailPage';
import { SupplierDetailPageSkeleton } from './SupplierDetailPageSkeleton';
import { SuppliersPage } from './SuppliersPage';
import { SupplierItemDetailPage } from './tabs/items/SupplierItemDetailPage';
import { SupplierItemDetailPageSkeleton } from './tabs/items/SupplierItemDetailPageSkeleton';

const routes: RouteObject[] = [
  { index: true, element: <SuppliersPage /> },
  { path: ':supplierSlug', element: <Navigate to="overview" replace /> },
  {
    path: ':supplierSlug/:tab',
    element: (
      <Suspense fallback={<SupplierDetailPageSkeleton />}>
        <SupplierDetailPage />
      </Suspense>
    ),
  },
  { path: ':supplierSlug/items/:itemSlug', element: <Navigate to="overview" replace /> },
  {
    path: ':supplierSlug/items/:itemSlug/:tab',
    element: (
      <Suspense fallback={<SupplierItemDetailPageSkeleton />}>
        <SupplierItemDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
