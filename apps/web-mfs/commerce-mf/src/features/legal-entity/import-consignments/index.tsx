import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { ImportConsignmentDetailPage } from './ImportConsignmentDetailPage';
import { ImportConsignmentDetailPageSkeleton } from './ImportConsignmentDetailPageSkeleton';
import { ImportConsignmentsPage } from './ImportConsignmentsPage';

const routes: RouteObject[] = [
  { index: true, element: <ImportConsignmentsPage /> },
  {
    path: ':slug',
    // The gate sits outside the boundary so a denied user never mounts the page and never fires its suspense query
    element: (
      <PermissionGate
        permission={LE_IMPORT_CONSIGNMENTS.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <Suspense fallback={<ImportConsignmentDetailPageSkeleton />}>
          <ImportConsignmentDetailPage />
        </Suspense>
      </PermissionGate>
    ),
  },
];

export default routes;
