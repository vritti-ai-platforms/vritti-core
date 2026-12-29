import {
  keepPreviousData,
  type UseMutationOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  AddImportCostVars,
  AddImportDeliveriesVars,
  CreateCustomsDeclarationVars,
  CreatedImportConsignment,
  CreateImportConsignmentPayload,
  CustomsDeclaration,
  CustomsDeclarationVars,
  DeleteImportCostVars,
  ImportConsignment,
  ImportConsignmentCounts,
  ImportConsignmentLine,
  ImportConsignmentsTableResponse,
  ImportCost,
  ImportWorkings,
  RecordDutyPaymentVars,
  RemoveImportDeliveryVars,
  SetAssessedChargeVars,
  SetDeclaredValueVars,
  SetImportConsignmentStatusVars,
  UpdateCustomsDeclarationVars,
  UpdateImportConsignmentVars,
  UpdateImportCostVars,
  UpdateImportLineVars,
} from '@/schemas/import-consignments';
import {
  addImportCost,
  addImportDeliveries,
  createCustomsDeclaration,
  createImportConsignment,
  deleteCustomsDeclaration,
  deleteImportConsignment,
  deleteImportCost,
  getCustomsDeclarations,
  getImportConsignment,
  getImportConsignmentCounts,
  getImportConsignmentLines,
  getImportConsignmentsTable,
  getImportCosts,
  getImportWorkings,
  postCustomsDeclaration,
  recordDutyPayment,
  removeImportDelivery,
  setAssessedCharge,
  setDeclaredValue,
  setImportConsignmentStatus,
  updateCustomsDeclaration,
  updateImportConsignment,
  updateImportCost,
  updateImportLine,
} from '@/services/legal-entity/import-consignments.service';
import {
  LE_CUSTOMS_DECLARATIONS_KEY,
  LE_IMPORT_CONSIGNMENT_COUNTS_KEY,
  LE_IMPORT_CONSIGNMENT_KEY,
  LE_IMPORT_CONSIGNMENT_LINES_KEY,
  LE_IMPORT_CONSIGNMENTS_TABLE_KEY,
  LE_IMPORT_COSTS_KEY,
  LE_IMPORT_WORKINGS_KEY,
} from './keys';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs an import command and refreshes what reads the consignment, its declarations and the stock it moved
function useImportCommand<TData, TVars>(mutationFn: (vars: TVars) => Promise<TData>, options?: Options<TData, TVars>) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.importConsignments,
        Tables.importLandedCosts,
        Tables.customsDeclarations,
        Tables.inventoryItemSites,
        Tables.inventoryItemQuants,
        Tables.inventoryItemCosts,
        Tables.inventoryItemQuantCosts,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}

// Fetches the consignments of the legal entity's sites; self-gates on the view permission
export function useImportConsignmentsTable() {
  const { available } = usePermission(LE_IMPORT_CONSIGNMENTS.view);
  return useQuery<ImportConsignmentsTableResponse, AxiosError>({
    queryKey: LE_IMPORT_CONSIGNMENTS_TABLE_KEY,
    queryFn: getImportConsignmentsTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}

// Fetches one consignment
export function useImportConsignment(id: string) {
  return useSuspenseQuery<ImportConsignment, AxiosError>({
    queryKey: LE_IMPORT_CONSIGNMENT_KEY(id),
    queryFn: () => getImportConsignment(id),
  });
}

// Fetches how many rows each of a consignment's tabs lists; self-gates on the view permission
export function useImportConsignmentCounts(id: string) {
  const { available } = usePermission(LE_IMPORT_CONSIGNMENTS.view);
  return useQuery<ImportConsignmentCounts, AxiosError>({
    queryKey: LE_IMPORT_CONSIGNMENT_COUNTS_KEY(id),
    queryFn: () => getImportConsignmentCounts(id),
    enabled: available,
  });
}

// Fetches a consignment's goods; self-gates on the view permission
export function useImportConsignmentLines(id: string) {
  const { available } = usePermission(LE_IMPORT_CONSIGNMENTS.view);
  return useQuery<ImportConsignmentLine[], AxiosError>({
    queryKey: LE_IMPORT_CONSIGNMENT_LINES_KEY(id),
    queryFn: () => getImportConsignmentLines(id),
    enabled: available,
  });
}

// Fetches how a consignment's duty and costs work out; self-gates on the view permission
export function useImportWorkings(id: string) {
  const { available } = usePermission(LE_IMPORT_CONSIGNMENTS.view);
  return useQuery<ImportWorkings, AxiosError>({
    queryKey: LE_IMPORT_WORKINGS_KEY(id),
    queryFn: () => getImportWorkings(id),
    enabled: available,
  });
}

// Fetches a consignment's costs; self-gates on the view permission
export function useImportCosts(id: string) {
  const { available } = usePermission(LE_IMPORT_CONSIGNMENTS.costs.view);
  return useQuery<ImportCost[], AxiosError>({
    queryKey: LE_IMPORT_COSTS_KEY(id),
    queryFn: () => getImportCosts(id),
    enabled: available,
  });
}

// Fetches a consignment's customs declarations; self-gates on the view permission
export function useCustomsDeclarations(id: string) {
  const { available } = usePermission(LE_IMPORT_CONSIGNMENTS.declarations.view);
  return useQuery<CustomsDeclaration[], AxiosError>({
    queryKey: LE_CUSTOMS_DECLARATIONS_KEY(id),
    queryFn: () => getCustomsDeclarations(id),
    enabled: available,
  });
}

// Puts deliveries coming to a site from abroad on a new consignment
export function useCreateImportConsignment(
  options?: Options<CreateResponse<CreatedImportConsignment>, CreateImportConsignmentPayload>,
) {
  return useImportCommand(createImportConsignment, options);
}

// Changes a consignment's delivery terms, transport document, arrival or notes
export function useUpdateImportConsignment(options?: Options<SuccessResponse, UpdateImportConsignmentVars>) {
  return useImportCommand(updateImportConsignment, options);
}

// Moves a consignment along its way
export function useSetImportConsignmentStatus(options?: Options<SuccessResponse, SetImportConsignmentStatusVars>) {
  return useImportCommand(setImportConsignmentStatus, options);
}

// Puts more deliveries on a consignment
export function useAddImportDeliveries(options?: Options<SuccessResponse, AddImportDeliveriesVars>) {
  return useImportCommand(addImportDeliveries, options);
}

// Takes a delivery off a consignment
export function useRemoveImportDelivery(options?: Options<SuccessResponse, RemoveImportDeliveryVars>) {
  return useImportCommand(removeImportDelivery, options);
}

// Corrects a line's commodity code or country of origin
export function useUpdateImportLine(options?: Options<SuccessResponse, UpdateImportLineVars>) {
  return useImportCommand(updateImportLine, options);
}

// Adds a cost to a consignment
export function useAddImportCost(options?: Options<SuccessResponse, AddImportCostVars>) {
  return useImportCommand(addImportCost, options);
}

// Changes a cost of a consignment
export function useUpdateImportCost(options?: Options<SuccessResponse, UpdateImportCostVars>) {
  return useImportCommand(updateImportCost, options);
}

// Takes a cost off a consignment
export function useDeleteImportCost(options?: Options<SuccessResponse, DeleteImportCostVars>) {
  return useImportCommand(deleteImportCost, options);
}

// Drafts a consignment's customs declaration, or an amendment of it
export function useCreateCustomsDeclaration(
  options?: Options<CreateResponse<{ id: string; declarationNumber: string }>, CreateCustomsDeclarationVars>,
) {
  return useImportCommand(createCustomsDeclaration, options);
}

// Changes a draft declaration
export function useUpdateCustomsDeclaration(options?: Options<SuccessResponse, UpdateCustomsDeclarationVars>) {
  return useImportCommand(updateCustomsDeclaration, options);
}

// Sets the customs value of a draft declaration's line
export function useSetDeclaredValue(options?: Options<SuccessResponse, SetDeclaredValueVars>) {
  return useImportCommand(setDeclaredValue, options);
}

// Sets what customs assessed for a charge on a draft declaration
export function useSetAssessedCharge(options?: Options<SuccessResponse, SetAssessedChargeVars>) {
  return useImportCommand(setAssessedCharge, options);
}

// Posts a draft declaration as what customs assessed
export function usePostCustomsDeclaration(options?: Options<SuccessResponse, CustomsDeclarationVars>) {
  return useImportCommand(postCustomsDeclaration, options);
}

// Records when we paid customs ourselves
export function useRecordDutyPayment(options?: Options<SuccessResponse, RecordDutyPaymentVars>) {
  return useImportCommand(recordDutyPayment, options);
}

// Deletes a draft declaration
export function useDeleteCustomsDeclaration(options?: Options<SuccessResponse, CustomsDeclarationVars>) {
  return useImportCommand(deleteCustomsDeclaration, options);
}

// Deletes a consignment
export function useDeleteImportConsignment(options?: Options<SuccessResponse, string>) {
  return useImportCommand(deleteImportConsignment, options);
}
