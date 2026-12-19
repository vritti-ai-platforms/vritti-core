import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ORG_TRANSPORT_DOCUMENTS } from '@vritti/commerce-permissions/transport-documents';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { TransportDocumentRulesTableResponse } from '@/schemas/transport-document-rules';
import { getTransportDocumentRulesTable } from '@/services/organization/transport-document-rules.service';
import { TRANSPORT_DOCUMENT_RULES_TABLE_KEY } from './keys';

// Fetches the transport document rules; self-gates on the settings view permission
export function useTransportDocumentRulesTable() {
  const { available } = usePermission(ORG_TRANSPORT_DOCUMENTS.view);
  return useQuery<TransportDocumentRulesTableResponse, AxiosError>({
    queryKey: TRANSPORT_DOCUMENT_RULES_TABLE_KEY,
    queryFn: getTransportDocumentRulesTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
