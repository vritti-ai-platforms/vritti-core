import type { AddOrderItemsDto } from '@commerce/orders/dto/request/add-order-items.dto';
import type { AddOrderPackageMaterialDto } from '@commerce/orders/dto/request/add-order-package-material.dto';
import type { AddOrderPackageMaterialsDto } from '@commerce/orders/dto/request/add-order-package-materials.dto';
import { AddOrderPackagingDto } from '@commerce/orders/dto/request/add-order-packaging.dto';
import type { ChangeOrderAllocationDto } from '@commerce/orders/dto/request/change-order-allocation.dto';
import type { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import type { CreateOrderPackageDto } from '@commerce/orders/dto/request/create-order-package.dto';
import type { HoldOrderDto } from '@commerce/orders/dto/request/hold-order.dto';
import type { MoveOrderPackageDto } from '@commerce/orders/dto/request/move-order-package.dto';
import type { OrderManualPaymentDto } from '@commerce/orders/dto/request/order-manual-payment.dto';
import type { RestockQueryDto } from '@commerce/orders/dto/request/restock-query.dto';
import type { ReverseOrderDeliveryDto } from '@commerce/orders/dto/request/reverse-order-delivery.dto';
import type { SealOrderPackageDto } from '@commerce/orders/dto/request/seal-order-package.dto';
import type { SetOrderPaymentStatusDto } from '@commerce/orders/dto/request/set-order-payment-status.dto';
import type { SetOrderTransportDocumentDto } from '@commerce/orders/dto/request/set-order-transport-document.dto';
import type { UndoOrderPackingDto } from '@commerce/orders/dto/request/undo-order-packing.dto';
import type { UndoOrderPickListDto } from '@commerce/orders/dto/request/undo-order-pick-list.dto';
import type { UpdateOrderChargesDto } from '@commerce/orders/dto/request/update-order-charges.dto';
import type { UpdateOrderItemDto } from '@commerce/orders/dto/request/update-order-item.dto';
import type { UpdateOrderPackageMaterialDto } from '@commerce/orders/dto/request/update-order-package-material.dto';
import type { UpdateOrderShipmentStatusDto } from '@commerce/orders/dto/request/update-order-shipment-status.dto';
import type { UpdateOrderStatusDto } from '@commerce/orders/dto/request/update-order-status.dto';
import type { VerifyOrderAllocationDto } from '@commerce/orders/dto/request/verify-order-allocation.dto';
import type { CreatedOrderItemResponseDto } from '@commerce/orders/dto/response/created-order-item-response.dto';
import type { CreatedOrderPackageMaterialResponseDto } from '@commerce/orders/dto/response/created-order-package-material-response.dto';
import type { CreatedOrderPackageResponseDto } from '@commerce/orders/dto/response/created-order-package-response.dto';
import type { CreatedOrderResponseDto } from '@commerce/orders/dto/response/created-order-response.dto';
import type { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import type { OrderDeliveryResponseDto } from '@commerce/orders/dto/response/order-delivery-response.dto';
import type {
  CreatedOrderManualPaymentResponseDto,
  OrderManualPaymentResponseDto,
} from '@commerce/orders/dto/response/order-manual-payment-response.dto';
import type { OrderNotPackedTableResponseDto } from '@commerce/orders/dto/response/order-not-packed-table-response.dto';
import type {
  OrderPaymentRefundCheckResponseDto,
  OrderPaymentResponseDto,
} from '@commerce/orders/dto/response/order-payment-response.dto';
import type { OrderPickListResponseDto } from '@commerce/orders/dto/response/order-pick-list-response.dto';
import type { OrderDetailResponseDto, OrderResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type {
  OrderTableResponseDto,
  OrderTableRowResponseDto,
} from '@commerce/orders/dto/response/order-table-response.dto';
import type { OrderTransportDocumentResponseDto } from '@commerce/orders/dto/response/order-transport-document-response.dto';
import type { PackageMaterialCandidateTableResponseDto } from '@commerce/orders/dto/response/package-material-candidate-table-response.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrdersGatewayService {
  private readonly logger = new Logger(OrdersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Opens an order staff take for a customer, with no items yet
  async create(dto: CreateOrderDto): Promise<CreateResponseDto<CreatedOrderResponseDto>> {
    this.logger.log(`site.orders.create — type: ${dto.type}, party: ${dto.partyId}`);
    return this.nats.send('commerce', 'site.orders.create', dto);
  }

  // Adds inventory items the site carries to an order staff placed, all of them or none
  async addItems(id: string, dto: AddOrderItemsDto): Promise<CreateResponseDto<CreatedOrderItemResponseDto[]>> {
    this.logger.log(`site.orders.items.add — id: ${id}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'site.orders.items.add', { id, ...dto });
  }

  // Records a payment staff took for the order outside any gateway, as recorded by the user
  async createManualPayment(
    id: string,
    dto: OrderManualPaymentDto,
    userId: string,
  ): Promise<CreateResponseDto<CreatedOrderManualPaymentResponseDto>> {
    this.logger.log(`site.orders.payments.create — id: ${id}, method: ${dto.method}`);
    return this.nats.send('commerce', 'site.orders.payments.create', { id, ...dto, createdBy: userId });
  }

  // Opens a new package for the order, from a packaging type or empty
  async createPackage(
    id: string,
    dto: CreateOrderPackageDto,
  ): Promise<CreateResponseDto<CreatedOrderPackageResponseDto>> {
    this.logger.log(`site.orders.createPackage — id: ${id}, packagingType: ${dto.packagingTypeId ?? 'none'}`);
    return this.nats.send('commerce', 'site.orders.createPackage', { id, ...dto });
  }

  // Holds packaging material for a package of the order
  async addPackageMaterial(
    id: string,
    packageId: string,
    dto: AddOrderPackageMaterialDto,
  ): Promise<CreateResponseDto<CreatedOrderPackageMaterialResponseDto>> {
    this.logger.log(`site.orders.addPackageMaterial — id: ${id}, package: ${packageId}, item: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'site.orders.addPackageMaterial', { id, packageId, ...dto });
  }

  // Puts several packaging materials into a package of the order in one go
  async addPackageMaterials(
    id: string,
    packageId: string,
    dto: AddOrderPackageMaterialsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.addPackageMaterials — id: ${id}, package: ${packageId}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'site.orders.addPackageMaterials', { id, packageId, ...dto });
  }

  // Updates order status
  async updateStatus(id: string, dto: UpdateOrderStatusDto, siteId: string): Promise<OrderResponseDto> {
    this.logger.log(`orders.updateStatus — id: ${id}, status: ${dto.status}`);
    const { address: siteAddress } = await this.siteService.findById(siteId);
    return this.nats.send('commerce', 'site.orders.updateStatus', { id, ...dto, siteAddress });
  }

  // Moves the order's shipment to its next shipment status; commerce moves the order with it
  async updateShipmentStatus(id: string, dto: UpdateOrderShipmentStatusDto, siteId: string): Promise<OrderResponseDto> {
    this.logger.log(`orders.updateShipmentStatus — id: ${id}, shipmentStatus: ${dto.shipmentStatus}`);
    const { address: siteAddress } = await this.siteService.findById(siteId);
    return this.nats.send('commerce', 'site.orders.updateShipmentStatus', { id, ...dto, siteAddress });
  }

  // Records the transport document a B2B order's next delivery travels with
  async setTransportDocument(id: string, dto: SetOrderTransportDocumentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.transportDocument.set — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.transportDocument.set', { id, ...dto });
  }

  // Takes a delivery to another of our sites back after it left
  async reverseDelivery(
    orderId: string,
    orderDeliveryId: string,
    dto: ReverseOrderDeliveryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.deliveries.reverse — order: ${orderId}, delivery: ${orderDeliveryId}`);
    return this.nats.send('commerce', 'site.orders.deliveries.reverse', { orderId, orderDeliveryId, ...dto });
  }

  // Sets the delivery charge and discount of an order staff placed
  async updateCharges(id: string, dto: UpdateOrderChargesDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.updateCharges — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.updateCharges', { id, ...dto });
  }

  // Changes the quantity, price and tax rate of one line of an order staff placed
  async updateItem(id: string, itemId: string, dto: UpdateOrderItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.items.update — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.orders.items.update', { id, itemId, ...dto });
  }

  // Changes a payment recorded against the order
  async updateManualPayment(id: string, paymentId: string, dto: OrderManualPaymentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.payments.update — id: ${id}, payment: ${paymentId}`);
    return this.nats.send('commerce', 'site.orders.payments.update', { id, paymentId, ...dto });
  }

  // Changes how much of a material a package of the order uses
  async updatePackageMaterial(
    id: string,
    packageId: string,
    materialId: string,
    dto: UpdateOrderPackageMaterialDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.updatePackageMaterial — id: ${id}, package: ${packageId}, material: ${materialId}`);
    return this.nats.send('commerce', 'site.orders.updatePackageMaterial', { id, packageId, materialId, ...dto });
  }

  // Sets where the order's money stands, as staff say
  async setPaymentStatus(id: string, dto: SetOrderPaymentStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.setPaymentStatus — id: ${id}, paymentStatus: ${dto.paymentStatus}`);
    return this.nats.send('commerce', 'site.orders.setPaymentStatus', { id, ...dto });
  }

  // Pauses an order that has not been handed over
  async hold(id: string, dto: HoldOrderDto): Promise<OrderResponseDto> {
    this.logger.log(`orders.hold — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.hold', { id, ...dto });
  }

  // Lifts the hold on an order
  async releaseHold(id: string): Promise<OrderResponseDto> {
    this.logger.log(`orders.releaseHold — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.releaseHold', { id });
  }

  // Takes the order back to unfulfilled, deleting its packages and freeing the stock set aside for it
  async undoPickList(id: string, dto: UndoOrderPickListDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.undoPickList — id: ${id}, materialReturns: ${dto.materialReturns?.length ?? 0}`);
    return this.nats.send('commerce', 'site.orders.undoPickList', { id, ...dto });
  }

  // Reopens the packing of an order before pickup, keeping its packed stock in the shipping area or moving it to storage
  async undoPacking(id: string, dto: UndoOrderPackingDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.undoPacking — id: ${id}, stock: ${dto.stock}, location: ${dto.locationId ?? 'none'}`);
    return this.nats.send('commerce', 'site.orders.undoPacking', { id, ...dto });
  }

  // What to pick for the order and where each item is stored
  async getPickList(id: string): Promise<OrderPickListResponseDto> {
    this.logger.log(`orders.pickList — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.pickList', { id });
  }

  // Moves one pick of the order to other stock of the same item, and answers with the pick list as it now reads
  async changeAllocation(
    id: string,
    allocationId: string,
    dto: ChangeOrderAllocationDto,
  ): Promise<OrderPickListResponseDto> {
    this.logger.log(`orders.changeAllocation — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.orders.changeAllocation', { id, allocationId, ...dto });
  }

  // Marks one pick of the order checked while packing, and answers with the pick list as it now reads
  async verifyAllocation(id: string, dto: VerifyOrderAllocationDto): Promise<OrderPickListResponseDto> {
    this.logger.log(`orders.verifyAllocation — id: ${id}`);
    if (!dto.code && !dto.allocationId) {
      throw new BadRequestException({
        label: 'Nothing to Verify',
        detail: 'Scan a code or choose the pick to verify.',
        errors: [{ field: 'code', message: 'Scan or enter a code' }],
      });
    }
    return this.nats.send('commerce', 'site.orders.verifyAllocation', { id, ...dto });
  }

  // Takes back the check of one pick of the order, and answers with the pick list as it now reads
  async unverifyAllocation(id: string, allocationId: string): Promise<OrderPickListResponseDto> {
    this.logger.log(`orders.unverifyAllocation — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.orders.unverifyAllocation', { id, allocationId });
  }

  // Holds packaging material for the order while it is packed, and answers with the pick list as it now reads
  async addPackaging(id: string, dto: AddOrderPackagingDto): Promise<OrderPickListResponseDto> {
    this.logger.log(`orders.addPackaging — id: ${id}, item: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'site.orders.addPackaging', { id, ...dto });
  }

  // Gives up packaging material held for the order, and answers with the pick list as it now reads
  async removePackaging(id: string, allocationId: string): Promise<OrderPickListResponseDto> {
    this.logger.log(`orders.removePackaging — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.orders.removePackaging', { id, allocationId });
  }

  // Seals a package of the order at its weight and size
  async sealPackage(id: string, packageId: string, dto: SealOrderPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.sealPackage — id: ${id}, package: ${packageId}, weightGrams: ${dto.weightGrams}`);
    return this.nats.send('commerce', 'site.orders.sealPackage', { id, packageId, ...dto });
  }

  // Opens a sealed package of the order again
  async reopenPackage(id: string, packageId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.reopenPackage — id: ${id}, package: ${packageId}`);
    return this.nats.send('commerce', 'site.orders.reopenPackage', { id, packageId });
  }

  // Moves a packed package of the order, and its stock, to another shipping location before pickup
  async movePackage(id: string, packageId: string, dto: MoveOrderPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.orders.movePackage — id: ${id}, package: ${packageId}, shippingLocation: ${dto.shippingLocationId}`,
    );
    return this.nats.send('commerce', 'site.orders.movePackage', { id, packageId, ...dto });
  }

  // Retries the refund of a payment of the order's checkout that no order uses, after the gateway refused it
  async refundPayment(id: string, paymentIntentId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.paymentIntents.refund — id: ${id}, payment: ${paymentIntentId}`);
    return this.nats.send('commerce', 'site.orders.paymentIntents.refund', { id, paymentIntentId });
  }

  // Asks the gateway where a pending refund stands and records what it says
  async checkRefund(id: string, paymentIntentId: string): Promise<OrderPaymentRefundCheckResponseDto> {
    this.logger.log(`site.orders.paymentIntents.checkRefund — id: ${id}, payment: ${paymentIntentId}`);
    return this.nats.send('commerce', 'site.orders.paymentIntents.checkRefund', { id, paymentIntentId });
  }

  // Finds an order by ID with full detail
  async findById(id: string): Promise<OrderDetailResponseDto> {
    this.logger.log(`orders.findById — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.findById', { id });
  }

  // Returns paginated, filtered, and sorted orders for the data table
  async findForTable(userId: string): Promise<OrderTableResponseDto> {
    this.logger.log('site.orders.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-orders');

    const { result, count } = await this.nats.send<{ result: OrderTableRowResponseDto[]; count: number }>(
      'commerce',
      'site.orders.table',
      state,
    );

    return { result, count, state, activeViewId };
  }

  // Returns one page of the packaging materials that can go into a package of the order
  async findPackageMaterialCandidatesTable(
    id: string,
    packageId: string,
    userId: string,
  ): Promise<PackageMaterialCandidateTableResponseDto> {
    this.logger.log(`site.orders.packageMaterialCandidatesTable — id: ${id}, package: ${packageId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-order-package-material-candidates',
    );
    const { result, count } = await this.nats.send<
      Omit<PackageMaterialCandidateTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.orders.packageMaterialCandidatesTable', { id, packageId, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of the order's picks that still have units to pack
  async findNotPackedTable(id: string, userId: string): Promise<OrderNotPackedTableResponseDto> {
    this.logger.log(`site.orders.notPackedTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-order-not-packed',
    );
    const { result, count } = await this.nats.send<Omit<OrderNotPackedTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'site.orders.notPackedTable',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Counts an order's items, its checkout's payments and the payments staff recorded, for its tabs
  async findCounts(id: string): Promise<OrderCountsResponseDto> {
    this.logger.log(`site.orders.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.findCounts', { id });
  }

  // The transport document a B2B order's next delivery travels with and whether its rule asks for one
  async findTransportDocument(id: string): Promise<OrderTransportDocumentResponseDto | null> {
    this.logger.log(`site.orders.transportDocument.find — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.transportDocument.find', { id });
  }

  // Lists the deliveries the order left in, with the customer invoice each was billed on
  async listDeliveries(orderId: string): Promise<OrderDeliveryResponseDto[]> {
    this.logger.log(`site.orders.deliveries.list — order: ${orderId}`);
    return this.nats.send('commerce', 'site.orders.deliveries.list', { orderId });
  }

  // Lists the payments of the order's checkout, each marked whether the order uses it and whether staff may refund it
  async listPayments(id: string): Promise<OrderPaymentResponseDto[]> {
    this.logger.log(`site.orders.paymentIntents.list — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.paymentIntents.list', { id });
  }

  // Lists the payments staff recorded against the order by hand, latest first
  async listManualPayments(id: string): Promise<OrderManualPaymentResponseDto[]> {
    this.logger.log(`site.orders.payments.findAll — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.payments.findAll', { id });
  }

  // Removes one line of an order staff placed
  async removeItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.items.remove — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.orders.items.remove', { id, itemId });
  }

  // Deletes a payment recorded against the order
  async deleteManualPayment(id: string, paymentId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.payments.delete — id: ${id}, payment: ${paymentId}`);
    return this.nats.send('commerce', 'site.orders.payments.delete', { id, paymentId });
  }

  // Deletes an open, empty package of the order, restocking or writing off its material
  async deletePackage(id: string, packageId: string, query: RestockQueryDto): Promise<SuccessResponseDto> {
    const restockLocationId = query.restockLocationId ?? null;
    this.logger.log(
      `site.orders.deletePackage — id: ${id}, package: ${packageId}, restockLocation: ${restockLocationId ?? 'wasted'}`,
    );
    return this.nats.send('commerce', 'site.orders.deletePackage', { id, packageId, restockLocationId });
  }

  // Takes a material out of a package of the order, restocking or writing it off
  async removePackageMaterial(
    id: string,
    packageId: string,
    materialId: string,
    query: RestockQueryDto,
  ): Promise<SuccessResponseDto> {
    const restockLocationId = query.restockLocationId ?? null;
    this.logger.log(
      `site.orders.removePackageMaterial — id: ${id}, package: ${packageId}, material: ${materialId}, restockLocation: ${restockLocationId ?? 'wasted'}`,
    );
    return this.nats.send('commerce', 'site.orders.removePackageMaterial', {
      id,
      packageId,
      materialId,
      restockLocationId,
    });
  }

  // Takes packed stock back out of a package of the order
  async unpackItem(id: string, packageId: string, packageItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.unpackItem — id: ${id}, package: ${packageId}, packageItem: ${packageItemId}`);
    return this.nats.send('commerce', 'site.orders.unpackItem', { id, packageId, packageItemId });
  }
}
