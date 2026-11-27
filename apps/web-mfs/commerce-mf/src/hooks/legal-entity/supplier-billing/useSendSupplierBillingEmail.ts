import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type { SendSupplierBillingEmailVars } from '@/schemas/supplier-billing';
import { sendSupplierBillingEmail } from '@/services/legal-entity/supplier-billing.service';

// Emails a posted self-invoice with its PDF to the supplier
export function useSendSupplierBillingEmail(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SendSupplierBillingEmailVars>, 'mutationFn'>,
) {
  return useMutation<SuccessResponse, AxiosError, SendSupplierBillingEmailVars>({
    ...options,
    mutationFn: sendSupplierBillingEmail,
  });
}
