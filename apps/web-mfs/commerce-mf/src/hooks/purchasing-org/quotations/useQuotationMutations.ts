import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type {
  AddQuotationItemVars,
  CreatedQuotation,
  CreateQuotationPayload,
  PostQuotationFormData,
  UpdateQuotationItemVars,
  UpdateQuotationPayload,
} from '@/schemas/quotations';
import {
  addQuotationItem,
  createQuotation,
  deleteQuotation,
  postQuotation,
  removeQuotationItem,
  removeQuotationPosting,
  updateQuotation,
  updateQuotationItem,
} from '@/services/purchasing-org/quotations.service';

type QuotationCommandOptions<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs a quotation command and refreshes whatever reads the tables it writes
function useQuotationCommand<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  tables: readonly Table[],
  options?: QuotationCommandOptions<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, tables);
      options?.onSuccess?.(...args);
    },
  });
}

// Records a draft quotation of the purchasing organization
export function useCreateQuotation(
  options?: QuotationCommandOptions<CreateResponse<CreatedQuotation>, CreateQuotationPayload>,
) {
  return useQuotationCommand(createQuotation, [Tables.supplierQuotations], options);
}

// Updates a quotation's header
export function useUpdateQuotation(
  quotationId: string,
  options?: QuotationCommandOptions<SuccessResponse, UpdateQuotationPayload>,
) {
  return useQuotationCommand((data) => updateQuotation({ quotationId, data }), [Tables.supplierQuotations], options);
}

// Deletes a quotation, removing its posting and the prices it wrote first
export function useDeleteQuotation(options?: QuotationCommandOptions<SuccessResponse, string>) {
  return useQuotationCommand(
    deleteQuotation,
    [Tables.supplierQuotations, Tables.supplierQuotationItems, Tables.supplierItemPrices],
    options,
  );
}

// Adds a line to a draft quotation; a new MRP joins the item's MRPs
export function useAddQuotationItem(
  quotationId: string,
  options?: QuotationCommandOptions<SuccessResponse, AddQuotationItemVars>,
) {
  return useQuotationCommand(
    (data) => addQuotationItem({ quotationId, data }),
    [Tables.supplierQuotationItems, Tables.inventoryItemMrps],
    options,
  );
}

// Updates a line of a draft quotation
export function useUpdateQuotationItem(
  quotationId: string,
  options?: QuotationCommandOptions<SuccessResponse, UpdateQuotationItemVars>,
) {
  return useQuotationCommand(
    ({ itemId, data }) => updateQuotationItem({ quotationId, itemId, data }),
    [Tables.supplierQuotationItems, Tables.inventoryItemMrps],
    options,
  );
}

// Removes a line from a draft quotation
export function useRemoveQuotationItem(
  quotationId: string,
  options?: QuotationCommandOptions<SuccessResponse, string>,
) {
  return useQuotationCommand(
    (itemId) => removeQuotationItem({ quotationId, itemId }),
    [Tables.supplierQuotationItems],
    options,
  );
}

// Posts a quotation as the purchasing organization's prices, adding the supplier items it is missing
export function usePostQuotation(
  quotationId: string,
  options?: QuotationCommandOptions<SuccessResponse, PostQuotationFormData>,
) {
  return useQuotationCommand(
    (data: PostQuotationFormData) => postQuotation({ quotationId, data }),
    [Tables.supplierQuotations, Tables.supplierItems, Tables.inventoryItemSourcingRules, Tables.supplierItemPrices],
    options,
  );
}

// Removes a quotation's posting, restoring the prices it replaced
export function useRemoveQuotationPosting(
  quotationId: string,
  options?: QuotationCommandOptions<SuccessResponse, void>,
) {
  return useQuotationCommand(
    () => removeQuotationPosting(quotationId),
    [Tables.supplierQuotations, Tables.supplierItemPrices],
    options,
  );
}
