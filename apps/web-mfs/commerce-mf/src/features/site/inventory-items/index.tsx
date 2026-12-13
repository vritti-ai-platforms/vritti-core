import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import type React from 'react';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { AddInventoryItemsPage } from './AddInventoryItemsPage';
import { AddInventoryItemsSkeleton } from './AddInventoryItemsSkeleton';
import { InventoryItemDetailPage } from './InventoryItemDetailPage';
import { InventoryItemDetailPageSkeleton } from './InventoryItemDetailPageSkeleton';
import { InventoryItemsPage } from './InventoryItemsPage';
import { QuantDetailPage } from './QuantDetailPage';

// The gate sits outside the boundary so a denied user never mounts the page and never fires its queries
function gated(permission: string, element: React.ReactNode, skeleton: React.ReactNode) {
  return (
    <PermissionGate
      permission={permission}
      fallback={({ reason, title, tip }) => (
        <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
      )}
    >
      <Suspense fallback={skeleton}>{element}</Suspense>
    </PermissionGate>
  );
}

const routes: RouteObject[] = [
  { index: true, element: <InventoryItemsPage /> },
  {
    // Static `add` outranks an item's `:itemSlug`
    path: 'add',
    element: gated(SITE_INVENTORY_ITEMS.setup.add, <AddInventoryItemsPage />, <AddInventoryItemsSkeleton />),
  },
  {
    path: ':itemSlug',
    element: (
      <Suspense fallback={<InventoryItemDetailPageSkeleton />}>
        <InventoryItemDetailPage />
      </Suspense>
    ),
  },
  { path: ':itemSlug/quants/:quantId', element: <QuantDetailPage /> },
];

export default routes;
