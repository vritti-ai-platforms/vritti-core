import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import type React from 'react';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { AddPurchaseItemsSkeleton } from '@/components/purchases/add-items/AddPurchaseItemsSkeleton';
import { PurchaseItemDetailSkeleton } from '@/components/purchases/item/PurchaseItemDetailSkeleton';
import { PurchaseItemListSkeleton } from '@/components/purchases/item-list/PurchaseItemListSkeleton';
import { PurchaseDetailSkeleton } from '@/components/purchases/PurchaseDetailSkeleton';
import { AddPurchaseItemsPage } from './AddPurchaseItemsPage';
import { PurchaseDetailPage } from './PurchaseDetailPage';
import { PurchaseItemListPage } from './PurchaseItemListPage';
import { PurchaseItemPage } from './PurchaseItemPage';
import { PurchaseSettingsPage } from './PurchaseSettingsPage';
import { PurchasesPage } from './PurchasesPage';

// The gate sits outside the boundary so a denied user never mounts the page and never fires its suspense query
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
  { index: true, element: <PurchasesPage /> },
  {
    // Static `items` outranks a purchase's `:purchaseSlug`
    path: 'items',
    element: gated(PO_PURCHASES.view, <PurchaseItemListPage />, <PurchaseItemListSkeleton />),
  },
  {
    // Static `settings` outranks a purchase's `:purchaseSlug`; `:tab?` lets Tabs own the active tab in the URL
    path: 'settings/:tab?',
    element: (
      <PermissionGate
        permission={PO_PURCHASES.settings.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <PurchaseSettingsPage />
      </PermissionGate>
    ),
  },
  {
    // Static `add` outranks an item's `:itemSlug`
    path: ':purchaseSlug/items/add',
    element: gated(PO_PURCHASES.edit, <AddPurchaseItemsPage />, <AddPurchaseItemsSkeleton />),
  },
  {
    // The static `items` segment outranks the purchase's `:tab?`
    path: ':purchaseSlug/items/:itemSlug/:tab?',
    element: gated(PO_PURCHASES.view, <PurchaseItemPage />, <PurchaseItemDetailSkeleton />),
  },
  {
    // `:tab?` lets Tabs own the active tab in the URL — deep links and back/forward work
    path: ':purchaseSlug/:tab?',
    element: gated(PO_PURCHASES.view, <PurchaseDetailPage />, <PurchaseDetailSkeleton />),
  },
];

export default routes;
