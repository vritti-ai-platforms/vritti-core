import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import type React from 'react';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { AddPurchaseItemsSkeleton } from '@/components/purchases/add-items/AddPurchaseItemsSkeleton';
import { DirectReceiptSkeleton } from '@/components/purchases/direct-receipts/DirectReceiptSkeleton';
import { PurchaseItemDetailSkeleton } from '@/components/purchases/item/PurchaseItemDetailSkeleton';
import { PurchaseDetailSkeleton } from '@/components/purchases/PurchaseDetailSkeleton';
import { ReceiveWithInvoiceSkeleton } from '@/components/purchases/receive-with-invoices/ReceiveWithInvoiceSkeleton';
import { AddPurchaseItemsPage } from './AddPurchaseItemsPage';
import { NewDirectReceiptPage } from './NewDirectReceiptPage';
import { NewReceiveWithInvoicePage } from './NewReceiveWithInvoicePage';
import { PurchaseDetailPage } from './PurchaseDetailPage';
import { PurchaseItemPage } from './PurchaseItemPage';
import { ReceiveWithInvoicePage } from './ReceiveWithInvoicePage';
import { SitePurchasesPage } from './SitePurchasesPage';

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
  { index: true, element: <SitePurchasesPage /> },
  {
    path: 'direct-receipts/new',
    element: gated(SITE_PURCHASES.receive, <NewDirectReceiptPage />, <DirectReceiptSkeleton />),
  },
  {
    path: 'receive-with-invoices/new',
    element: gated(SITE_PURCHASES.receive, <NewReceiveWithInvoicePage />, <ReceiveWithInvoiceSkeleton />),
  },
  {
    path: 'receive-with-invoices/:invoiceSlug',
    element: gated(SITE_PURCHASES.view, <ReceiveWithInvoicePage />, <ReceiveWithInvoiceSkeleton />),
  },
  {
    // Static `add` outranks an item's `:itemSlug`
    path: ':purchaseSlug/items/add',
    element: gated(SITE_PURCHASES.edit, <AddPurchaseItemsPage />, <AddPurchaseItemsSkeleton />),
  },
  {
    // The static `items` segment outranks the purchase's `:tab?`
    path: ':purchaseSlug/items/:itemSlug',
    element: gated(SITE_PURCHASES.view, <PurchaseItemPage />, <PurchaseItemDetailSkeleton buys={false} />),
  },
  {
    // `:tab?` lets Tabs own the active tab in the URL — its items open a page of their own
    path: ':purchaseSlug/:tab?',
    element: gated(SITE_PURCHASES.view, <PurchaseDetailPage />, <PurchaseDetailSkeleton buys={false} />),
  },
];

export default routes;
