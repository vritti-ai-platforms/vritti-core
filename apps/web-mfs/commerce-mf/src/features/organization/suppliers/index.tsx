import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { SupplierDetailPage } from './SupplierDetailPage';
import { SupplierDetailPageSkeleton } from './SupplierDetailPageSkeleton';
import { SupplierSettingsPage } from './SupplierSettingsPage';
import { SuppliersPage } from './SuppliersPage';
import { SupplierItemDetailPage } from './tabs/items/SupplierItemDetailPage';
import { SupplierItemDetailPageSkeleton } from './tabs/items/SupplierItemDetailPageSkeleton';

const routes: RouteObject[] = [
  { index: true, element: <SuppliersPage /> },
  {
    // Static `settings` outranks a supplier's `:supplierSlug`
    path: 'settings',
    element: (
      <PermissionGate
        permission={ORG_SUPPLIERS.settings.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <SupplierSettingsPage />
      </PermissionGate>
    ),
  },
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
