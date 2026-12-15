import { ORG_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import type { RouteObject } from 'react-router-dom';
import { EWayBillThresholdsPage } from './EWayBillThresholdsPage';

const routes: RouteObject[] = [
  {
    index: true,
    element: (
      <PermissionGate
        permission={ORG_STOCK_TRANSFERS.settings.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <EWayBillThresholdsPage />
      </PermissionGate>
    ),
  },
];

export default routes;
