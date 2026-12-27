import { useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type { SetSitePaymentTermFormData, SupplierSitePaymentTerm } from '@/schemas/supplier-po-enrollments';
import {
  deleteSitePaymentTerm,
  getSitePaymentTerms,
  setSitePaymentTerm,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_SITE_PAYMENT_TERMS_KEY } from './keys';

// Fetches the receiving sites with a payment term of their own; self-gates on the view permission
export function useSitePaymentTerms(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.view);
  return useQuery<SupplierSitePaymentTerm[], AxiosError>({
    queryKey: PO_SUPPLIER_SITE_PAYMENT_TERMS_KEY(supplierId),
    queryFn: () => getSitePaymentTerms(supplierId),
    enabled: available,
  });
}

// Sets the payment term one receiving site's orders carry
export function useSetSitePaymentTerm(
  supplierId: string,
  options?: CommandOptions<SuccessResponse, SetSitePaymentTermFormData>,
) {
  return useSupplierCommand(
    (data) => setSitePaymentTerm({ supplierId, ...data }),
    [Tables.supplierPoEnrollments],
    options,
  );
}

// Removes a receiving site's own payment term
export function useDeleteSitePaymentTerm(supplierId: string, options?: CommandOptions<SuccessResponse, string>) {
  return useSupplierCommand(
    (siteId) => deleteSitePaymentTerm({ supplierId, siteId }),
    [Tables.supplierPoEnrollments],
    options,
  );
}
