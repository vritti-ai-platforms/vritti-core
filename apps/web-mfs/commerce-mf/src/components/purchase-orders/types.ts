import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  AddPurchaseOrderDeliveryCostVars,
  PurchaseOrderDeliveryCostRef,
  PurchaseOrderDeliveryCosts,
  SetDeliveryCostReceiptPayeeVars,
  UpdatePurchaseOrderDeliveryCostVars,
} from '@/schemas/delivery-costs';
import type { GoodsReceiptsTableResponse } from '@/schemas/goods-receipts';
import type { InboundDeliveriesTableResponse } from '@/schemas/inbound-deliveries';
import type {
  AddPurchaseOrderItemPayload,
  ChangePurchaseOrderExchangeRatePayload,
  ChangePurchaseOrderSupplierPayload,
  CreatedPurchaseOrderItem,
  CreatePurchaseOrderPayload,
  PurchaseOrderCounts,
  PurchaseOrderData,
  PurchaseOrderDetail,
  PurchaseOrderItemDefaults,
  PurchaseOrderItemRef,
  PurchaseOrderItemsTableResponse,
  PurchaseOrderProblemsResponse,
  PurchaseOrderScheduleLine,
  PurchaseOrderScheduleLineRef,
  PurchaseOrderSupplyCost,
  PurchaseOrdersTableResponse,
  RejectPurchaseOrderPayload,
  SendPurchaseOrderEmailPayload,
  SetPurchaseOrderConversionRatePayload,
  SetPurchaseOrderItemControlsPayload,
  UpdatePurchaseOrderItemPayload,
  UpdatePurchaseOrderNotesPayload,
  UpdatePurchaseOrderSupplierContactPayload,
  UpdatePurchaseOrderTaxDatePayload,
} from '@/schemas/purchase-orders';

export interface PurchaseOrderPermissions {
  view: string;
  add?: string;
  edit?: string;
  delete?: string;
  approve?: string;
  send?: string;
  cancel?: string;
  // Marking an order delivery completed, the one thing the receiving site changes on it
  complete: string;
}

export type Mutation<TData, TVars> = (
  options?: Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>,
) => UseMutationResult<TData, AxiosError, TVars>;

export type UsePurchaseOrdersTable = () => {
  data: PurchaseOrdersTableResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
};
export type UsePurchaseOrder = (id: string) => { data: PurchaseOrderDetail };
export type UsePurchaseOrderCounts = (id: string) => { data: PurchaseOrderCounts | undefined; isLoading: boolean };
export type UsePurchaseOrderItemIds = (id: string) => { data: string[] };
export type UsePurchaseOrderItemDefaults = (
  id: string,
  inventoryItemId: string | undefined,
  uomId: string | undefined,
  mrpId?: string | null,
) => { data: PurchaseOrderItemDefaults | undefined; isFetching: boolean };
export type UsePurchaseOrderItemsTable = (id: string) => {
  data: PurchaseOrderItemsTableResponse | undefined;
  isLoading: boolean;
};
export type UsePurchaseOrderGoodsReceiptsTable = (id: string) => {
  data: GoodsReceiptsTableResponse | undefined;
  isLoading: boolean;
};
export type UsePurchaseOrderInboundDeliveriesTable = (id: string) => {
  data: InboundDeliveriesTableResponse | undefined;
  isLoading: boolean;
};
export type UsePurchaseOrderProblems = (id: string) => { data: PurchaseOrderProblemsResponse | undefined };
export type UsePurchaseOrderSupplyCost = (
  id: string,
  options: { enabled: boolean },
) => { data: PurchaseOrderSupplyCost | undefined; isLoading: boolean };
export type UsePurchaseOrderScheduleLines = (
  id: string,
  itemId: string,
) => { data: PurchaseOrderScheduleLine[] | undefined; isLoading: boolean };

export type UseCreatePurchaseOrder = Mutation<CreateResponse<PurchaseOrderData>, CreatePurchaseOrderPayload>;
export type UseAddPurchaseOrderItem = Mutation<CreateResponse<CreatedPurchaseOrderItem>, AddPurchaseOrderItemPayload>;
export type UseUpdatePurchaseOrderItem = Mutation<SuccessResponse, UpdatePurchaseOrderItemPayload>;
export type UseSetPurchaseOrderItemControls = Mutation<SuccessResponse, SetPurchaseOrderItemControlsPayload>;
export type UseRemovePurchaseOrderItem = Mutation<SuccessResponse, PurchaseOrderItemRef>;
export type UsePurchaseOrderDeliveryCosts = (id: string) => {
  data: PurchaseOrderDeliveryCosts | undefined;
  isLoading: boolean;
};
export type UseAddPurchaseOrderDeliveryCost = Mutation<SuccessResponse, AddPurchaseOrderDeliveryCostVars>;
export type UseUpdatePurchaseOrderDeliveryCost = Mutation<SuccessResponse, UpdatePurchaseOrderDeliveryCostVars>;
export type UseWorkOutDeliveryCostsAgain = Mutation<SuccessResponse, string>;
export type UseSetDeliveryCostReceiptPayee = Mutation<SuccessResponse, SetDeliveryCostReceiptPayeeVars>;
export type UseRemovePurchaseOrderDeliveryCost = Mutation<SuccessResponse, PurchaseOrderDeliveryCostRef>;
export type UsePurchaseOrderScheduleLineAction = Mutation<SuccessResponse, PurchaseOrderScheduleLineRef>;
export type UseUpdatePurchaseOrderNotes = Mutation<SuccessResponse, UpdatePurchaseOrderNotesPayload>;
export type UseUpdatePurchaseOrderSupplierContact = Mutation<
  SuccessResponse,
  UpdatePurchaseOrderSupplierContactPayload
>;
export type UseChangePurchaseOrderSupplier = Mutation<SuccessResponse, ChangePurchaseOrderSupplierPayload>;
export type UseChangePurchaseOrderExchangeRate = Mutation<SuccessResponse, ChangePurchaseOrderExchangeRatePayload>;
export type UseSetPurchaseOrderConversionRate = Mutation<SuccessResponse, SetPurchaseOrderConversionRatePayload>;
export type UseConfirmPurchaseOrder = Mutation<SuccessResponse, string>;
export type UseCancelPurchaseOrder = Mutation<SuccessResponse, string>;
export type UseSendPurchaseOrder = Mutation<SuccessResponse, string>;
export type UseApprovePurchaseOrder = Mutation<SuccessResponse, string>;
export type UseRejectPurchaseOrder = Mutation<SuccessResponse, RejectPurchaseOrderPayload>;
export type UseMovePurchaseOrderBackToDraft = Mutation<SuccessResponse, string>;
export type UseUpdatePurchaseOrderTaxDate = Mutation<SuccessResponse, UpdatePurchaseOrderTaxDatePayload>;
export type UseSendPurchaseOrderEmail = Mutation<SuccessResponse, SendPurchaseOrderEmailPayload>;
export type UseCompletePurchaseOrderDelivery = Mutation<SuccessResponse, string>;
export type UseDeletePurchaseOrder = Mutation<SuccessResponse, string>;
export type UseDownloadPurchaseOrderPdf = Mutation<Blob, string>;
