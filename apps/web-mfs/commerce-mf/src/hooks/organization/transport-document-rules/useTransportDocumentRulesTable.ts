import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ORG_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { TransportDocumentRulesTableResponse } from '@/schemas/transport-document-rules';
import { getTransportDocumentRulesTable } from '@/services/organization/transport-document-rules.service';
import { TRANSPORT_DOCUMENT_RULES_TABLE_KEY } from './keys';

// Fetches the transport document rules; self-gates on the settings view permission
export function useTransportDocumentRulesTable() {
  const { available } = usePermission(ORG_STOCK_TRANSFERS.settings.view);
  return useQuery<TransportDocumentRulesTableResponse, AxiosError>({
    queryKey: TRANSPORT_DOCUMENT_RULES_TABLE_KEY,
    queryFn: getTransportDocumentRulesTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
