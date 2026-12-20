import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import type React from 'react';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { OutboundDeliveriesPage } from './OutboundDeliveriesPage';
import { OutboundDeliveryDetailPage } from './OutboundDeliveryDetailPage';
import { OutboundDeliveryDetailPageSkeleton } from './OutboundDeliveryDetailPageSkeleton';

// The gate sits outside the boundary so a denied user never mounts the page and never fires its suspense query
function gated(permission: string, element: React.ReactNode, skeleton?: React.ReactNode) {
  return (
    <PermissionGate
      permission={permission}
      fallback={({ reason, title, tip }) => (
        <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
      )}
    >
      {skeleton ? <Suspense fallback={skeleton}>{element}</Suspense> : element}
    </PermissionGate>
  );
}

const routes: RouteObject[] = [
  { index: true, element: gated(SITE_OUTBOUND_DELIVERIES.view, <OutboundDeliveriesPage />) },
  {
    path: ':deliverySlug',
    element: gated(
      SITE_OUTBOUND_DELIVERIES.view,
      <OutboundDeliveryDetailPage />,
      <OutboundDeliveryDetailPageSkeleton />,
    ),
  },
];

export default routes;
