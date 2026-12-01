import { Suspense } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { SupplierQuotationPageSkeleton } from '@/components/suppliers/tabs/quotations/SupplierQuotationPageSkeleton';
import { SupplierDetailPage } from './SupplierDetailPage';
import { SupplierDetailPageSkeleton } from './SupplierDetailPageSkeleton';
import { SuppliersPage } from './SuppliersPage';
import { SupplierQuotationPage } from './tabs/quotations/SupplierQuotationPage';

const routes: RouteObject[] = [
  { index: true, element: <SuppliersPage /> },
  { path: ':supplierSlug', element: <Navigate to="overview" replace /> },
  {
    path: ':supplierSlug/quotations/:quotationSlug',
    element: (
      <Suspense fallback={<SupplierQuotationPageSkeleton editable />}>
        <SupplierQuotationPage />
      </Suspense>
    ),
  },
  {
    path: ':supplierSlug/:tab',
    element: (
      <Suspense fallback={<SupplierDetailPageSkeleton />}>
        <SupplierDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
