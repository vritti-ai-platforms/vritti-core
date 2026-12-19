import { ORG_TRANSPORT_DOCUMENTS } from '@vritti/commerce-permissions/transport-documents';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import type { RouteObject } from 'react-router-dom';
import { TransportDocumentRulesPage } from './TransportDocumentRulesPage';

const routes: RouteObject[] = [
  {
    index: true,
    element: (
      <PermissionGate
        permission={ORG_TRANSPORT_DOCUMENTS.view}
        fallback={({ reason, title, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
        )}
      >
        <TransportDocumentRulesPage />
      </PermissionGate>
    ),
  },
];

export default routes;
