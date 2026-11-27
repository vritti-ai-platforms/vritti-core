import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { SupplierBillingDetailSkeleton } from '@/components/supplier-billing/SupplierBillingDetailSkeleton';
import { SupplierEnrollmentDetailSkeleton } from '@/components/suppliers/SupplierEnrollmentDetailSkeleton';
import { SupplierQuotationPageSkeleton } from '@/components/suppliers/tabs/quotations/SupplierQuotationPageSkeleton';
import { SupplierSiteItemDetailSkeleton } from '@/components/suppliers/tabs/site-items/SupplierSiteItemDetailSkeleton';
import { SupplierDetailPage } from './SupplierDetailPage';
import { SuppliersPage } from './SuppliersPage';
import { SupplierBillingPage } from './tabs/billing/SupplierBillingPage';
import { SupplierQuotationPage } from './tabs/quotations/SupplierQuotationPage';
import { SupplierSiteItemDetailPage } from './tabs/site-items/SupplierSiteItemDetailPage';

const routes: RouteObject[] = [
  { index: true, element: <SuppliersPage /> },
  {
    path: ':supplierSlug',
    element: (
      <Suspense fallback={<SupplierEnrollmentDetailSkeleton />}>
        <SupplierDetailPage />
      </Suspense>
    ),
  },
  {
    path: ':supplierSlug/quotations/:quotationSlug',
    element: (
      <Suspense fallback={<SupplierQuotationPageSkeleton />}>
        <SupplierQuotationPage />
      </Suspense>
    ),
  },
  {
    path: ':supplierSlug/billing/:invoiceSlug',
    element: (
      <Suspense fallback={<SupplierBillingDetailSkeleton />}>
        <SupplierBillingPage />
      </Suspense>
    ),
  },
  {
    path: ':supplierSlug/site-items/:itemSlug',
    element: (
      <Suspense fallback={<SupplierSiteItemDetailSkeleton />}>
        <SupplierSiteItemDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
