import { type GoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-response.dto';
import { type GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import { type InboundDeliveryResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-response.dto';
import { type InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import { type AddPurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/add-purchase-order-item.dto';
import { type ChangePurchaseOrderExchangeRateDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import { type ChangePurchaseOrderSupplierDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import { type PoCreatePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/po-create-purchase-order.dto';
import type {
  AddPurchaseOrderDeliveryCostDto,
  SetDeliveryCostReceiptPayeeDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '@commerce/purchase-orders/dto/request/purchase-order-delivery-cost.dto';
import { type PurchaseOrderItemDefaultsQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-item-defaults-query.dto';
import { type RejectPurchaseOrderDto } from '@commerce/purchase-orders/dto/request/reject-purchase-order.dto';
import { type SendPurchaseOrderEmailDto } from '@commerce/purchase-orders/dto/request/send-purchase-order-email.dto';
import { type SetPurchaseOrderConversionRateDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import type { SetPurchaseOrderItemControlsDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-item-controls.dto';
import { type SetPurchaseOrderSupplierContactDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-supplier-contact.dto';
import { type UpdatePurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-item.dto';
import { type UpdatePurchaseOrderNotesDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-notes.dto';
import { type UpdatePurchaseOrderTaxDateDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import { type CreatedPurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/created-purchase-order-item-response.dto';
import { type PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import type { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import { type PurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-detail-response.dto';
import { type PurchaseOrderItemDefaultsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-defaults-response.dto';
import { type PurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-response.dto';
import {
  type PurchaseOrderItemTableResponseDto,
  type PurchaseOrderItemTableRowResponseDto,
} from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import { type PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import {
  type PurchaseOrderResponseDto,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
} from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import { type PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import type { PurchaseOrderSupplyCostResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import { type PurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-table-response.dto';
import {
  PurchaseOrderDocumentsService,
  type PurchaseOrderPdf,
} from '@commerce/purchase-orders/services/purchase-order-documents.service';
import { PurchaseOrderSupplyTotalsService } from '@commerce/purchase-orders/services/purchase-order-supply-totals.service';
import {
  PurchaseNamesService,
  type UnnamedPurchaseOrderDetail,
} from '@commerce/purchases/services/purchase-names.service';
import { type PurchaseOrderBillingSummaryResponseDto } from '@commerce/supplier-billing/dto/response/purchase-order-billing-summary-response.dto';
import { type SupplierBillingResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import { type SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { type CreateResponseDto, type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { type SiteTaxContext, SiteTaxContextService } from '@/owner-names/site-tax-context.service';

@Injectable()
export class PoPurchaseOrdersGatewayService {
  private readonly logger = new Logger(PoPurchaseOrdersGatewayService.name);

  private static readonly UNSENT_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.DRAFT,
    PurchaseOrderStatusValues.APPROVED,
  ];
  constructor(
    private readonly nats: NatsClientService,
    private readonly siteTaxContexts: SiteTaxContextService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly purchaseNames: PurchaseNamesService,
    private readonly documents: PurchaseOrderDocumentsService,
    private readonly supplyTotals: PurchaseOrderSupplyTotalsService,
  ) {}

  // Updates the notes of a purchase order of one of the purchasing organization's sites
  updateNotes(id: string, dto: UpdatePurchaseOrderNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateNotes — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.updateNotes', { id, notes: dto.notes ?? null });
  }

  // Sends a draft purchase order, for approval first when its supplier's terms ask for it, or an approved one; a PO to
  // one of our sites goes with both sites' tax context, as confirming it places the supplying site's order
  async send(id: string, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.send — id: ${id}`);
    const po = await this.findPurchaseOrder(id);
    if (po.supplyingSiteId === null) return this.nats.send('commerce', 'po.purchaseOrders.send', { id });
    const contexts = await this.siteTaxContexts.require(orgId, [po.siteId, po.supplyingSiteId]);
    return this.nats.send('commerce', 'po.purchaseOrders.send', {
      id,
      internalSupply: { receivingSite: contexts.get(po.siteId), supplyingSite: contexts.get(po.supplyingSiteId) },
    });
  }

  // Approves a purchase order waiting for approval
  approve(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.approve — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.approve', { id });
  }

  // Rejects a purchase order waiting for approval back to draft with a reason
  reject(id: string, dto: RejectPurchaseOrderDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.reject — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.reject', { id, ...dto });
  }

  // Moves an approved purchase order back to draft so it can be changed
  backToDraft(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.backToDraft — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.backToDraft', { id });
  }

  // Sets a draft purchase order's supplier contact from the supplier's contacts, emails, phones and addresses
  setSupplierContact(id: string, dto: SetPurchaseOrderSupplierContactDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.setSupplierContact — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.setSupplierContact', { id, ...dto });
  }

  // Returns one purchase order with the names of who asked to send, approved and last rejected it
  async findById(id: string, orgId: string): Promise<PurchaseOrderDetailResponseDto> {
    this.logger.log(`po.purchaseOrders.findById — id: ${id}`);
    const po = await this.nats.send<UnnamedPurchaseOrderDetail>('commerce', 'po.purchaseOrders.findById', { id });
    return this.purchaseNames.withOrderApprovalNames(orgId, po);
  }

  // Returns the purchasing organization's purchase orders for the data table
  async findForTable(userId: string, orgId: string): Promise<PurchaseOrderTableResponseDto> {
    this.logger.log('po.purchaseOrders.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-purchase-orders');
    const { result, count } = await this.nats.send<{ result: PurchaseOrderResponseDto[]; count: number }>(
      'commerce',
      'po.purchaseOrders.table',
      state,
    );
    return {
      result: await this.supplyTotals.withSupplyTotals(orgId, 'po.purchaseOrders.supplyTotals', result),
      count,
      state,
      activeViewId,
    };
  }

  // Returns a purchase order's lines for the data table using persisted table state
  async findItemsTable(id: string, userId: string): Promise<PurchaseOrderItemTableResponseDto> {
    this.logger.log(`po.purchaseOrders.itemsTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-order-${id}-items`,
    );
    const { result, count } = await this.nats.send<{ result: PurchaseOrderItemTableRowResponseDto[]; count: number }>(
      'commerce',
      'po.purchaseOrders.itemsTable',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the goods receipts counted against a purchase order, for the data table
  async findGoodsReceiptTable(id: string, userId: string): Promise<GoodsReceiptTableResponseDto> {
    this.logger.log(`po.purchaseOrders.goodsReceipts — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-order-${id}-goods-receipts`,
    );
    const { result, count } = await this.nats.send<{ result: GoodsReceiptResponseDto[]; count: number }>(
      'commerce',
      'po.purchaseOrders.goodsReceipts',
      { purchaseOrderId: id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the inbound deliveries carrying a line of a purchase order, for the data table
  async findInboundDeliveryTable(id: string, userId: string): Promise<InboundDeliveryTableResponseDto> {
    this.logger.log(`po.purchaseOrders.inboundDeliveries — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-order-${id}-inbound-deliveries`,
    );
    const { result, count } = await this.nats.send<{ result: InboundDeliveryResponseDto[]; count: number }>(
      'commerce',
      'po.purchaseOrders.inboundDeliveries',
      { purchaseOrderId: id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the invoices with a line invoicing a purchase order for the data table, each site named
  async findInvoicesTable(
    purchaseOrderId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierBillingTableResponseDto> {
    this.logger.log(`po.purchaseOrders.billing.table — purchaseOrderId: ${purchaseOrderId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-order-${purchaseOrderId}-invoices`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierBillingResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'po.purchaseOrders.billing.table', { purchaseOrderId, ...state });
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns the schedule lines of a purchase order line with the purchases they order for and how far each is filled
  findScheduleLines(id: string, itemId: string): Promise<PurchaseOrderScheduleLineResponseDto[]> {
    this.logger.log(`po.purchaseOrders.items.scheduleLines — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.items.scheduleLines', { id, itemId });
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoice lines, grouped by order line
  findProblems(id: string): Promise<PurchaseOrderProblemsResponseDto> {
    this.logger.log(`po.purchaseOrders.problems — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.problems', { id });
  }

  // Returns what a purchase order's goods cost the site of ours that supplies them when no invoice follows, or that its
  // own prices stand
  async findSupplyCost(id: string, orgId: string): Promise<PurchaseOrderSupplyCostResponseDto> {
    this.logger.log(`po.purchaseOrders.supplyCost — id: ${id}`);
    const { internalSupply } = await this.internalSupplyOf(id, orgId);
    return this.nats.send('commerce', 'po.purchaseOrders.supplyCost', {
      id,
      ...(internalSupply ? { internalSupply } : {}),
    });
  }

  // Rolls a purchase order's invoices up into counts and the share of the due quantity invoiced
  findInvoicesSummary(purchaseOrderId: string): Promise<PurchaseOrderBillingSummaryResponseDto> {
    this.logger.log(`po.purchaseOrders.billing.summary — purchaseOrderId: ${purchaseOrderId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.billing.summary', { purchaseOrderId });
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  findCounts(id: string): Promise<PurchaseOrderCountsResponseDto> {
    this.logger.log(`po.purchaseOrders.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.findCounts', { id });
  }

  // Deletes a draft purchase order
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.delete', { id });
  }
  // Creates a new purchase order
  async create(dto: PoCreatePurchaseOrderDto): Promise<CreateResponseDto<PurchaseOrderResponseDto>> {
    this.logger.log(`po.purchaseOrders.create — supplier: ${dto.supplierId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.create', dto);
  }
  // Adds a line item to a purchase order
  async addItem(
    id: string,
    dto: AddPurchaseOrderItemDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedPurchaseOrderItemResponseDto>> {
    this.logger.log(`po.purchaseOrders.addItem — id: ${id}, inventoryItemId: ${dto.inventoryItemId}`);
    const supply = await this.internalSupplyOf(id, orgId);
    // A line to one of our sites carries no typed price: the supplying company's catalog prices it as it is saved
    const unitPrice = supply.internalSupply ? { currency: supply.currencyCode, value: '0' } : dto.unitPrice;
    if (!unitPrice) {
      throw new BadRequestException({
        label: 'Unit Price Required',
        detail: 'Enter what the supplier charges for one unit.',
        errors: [{ field: 'unitPrice', message: 'Unit price is required' }],
      });
    }
    return this.nats.send('commerce', 'po.purchaseOrders.addItem', {
      purchaseOrderId: id,
      ...dto,
      unitPrice,
      ...(supply.internalSupply ? { internalSupply: supply.internalSupply } : {}),
    });
  }
  // Adds a delivery cost to a purchase order
  addDeliveryCost(id: string, dto: AddPurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.add — id: ${id}, category: ${dto.category}`);
    return this.nats.send('commerce', 'po.purchaseOrders.deliveryCosts.add', { purchaseOrderId: id, ...dto });
  }
  // Updates a line item on a purchase order
  async updateItem(
    id: string,
    itemId: string,
    dto: UpdatePurchaseOrderItemDto,
    orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateItem — id: ${id}, itemId: ${itemId}`);
    const supply = await this.internalSupplyOf(id, orgId);
    return this.nats.send('commerce', 'po.purchaseOrders.updateItem', {
      purchaseOrderId: id,
      itemId,
      ...dto,
      ...(supply.internalSupply ? { internalSupply: supply.internalSupply } : {}),
    });
  }

  // Changes how a line of a purchase order is delivered and invoiced
  setItemControls(id: string, itemId: string, dto: SetPurchaseOrderItemControlsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.setItemControls — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.setItemControls', { ...dto, id, itemId });
  }
  // Changes a delivery cost of a purchase order
  updateDeliveryCost(id: string, costId: string, dto: UpdatePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.update — id: ${id}, costId: ${costId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.deliveryCosts.update', {
      purchaseOrderId: id,
      id: costId,
      ...dto,
    });
  }

  // Works a purchase order's delivery costs out again after what an item was missing was added
  workOutDeliveryCostsAgain(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.workOutAgain — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.deliveryCosts.workOutAgain', { id });
  }

  // Names who is paid what a goods receipt took of a delivery cost
  setDeliveryCostReceiptPayee(
    id: string,
    receiptId: string,
    dto: SetDeliveryCostReceiptPayeeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.setReceiptPayee — id: ${id}, receiptId: ${receiptId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.deliveryCosts.setReceiptPayee', {
      purchaseOrderId: id,
      receiptId,
      ...dto,
    });
  }
  // Sets a purchase order's tax date and moves the lines that follow it
  async updateTaxDate(id: string, dto: UpdatePurchaseOrderTaxDateDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateTaxDate — id: ${id}, date: ${dto.taxDate}`);
    return this.nats.send('commerce', 'po.purchaseOrders.updateTaxDate', { id, ...dto });
  }
  // Confirms a purchase order its supplier has accepted
  confirm(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateStatus — id: ${id}, status: CONFIRMED`);
    return this.nats.send('commerce', 'po.purchaseOrders.updateStatus', { id, status: 'CONFIRMED' });
  }

  // Cancels a purchase order nothing is received against
  cancel(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateStatus — id: ${id}, status: CANCELLED`);
    return this.nats.send('commerce', 'po.purchaseOrders.updateStatus', { id, status: 'CANCELLED' });
  }
  // Changes purchase order supplier
  async changeSupplier(id: string, dto: ChangePurchaseOrderSupplierDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.changeSupplier — id: ${id}, supplier: ${dto.supplierId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.changeSupplier', { id, ...dto });
  }
  // Changes the exchange rate of a purchase order in another currency than the legal entity's
  async changeExchangeRate(id: string, dto: ChangePurchaseOrderExchangeRateDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchaseOrders.changeExchangeRate — id: ${id}, rate: ${dto.exchangeRate.fromUnits}:${dto.exchangeRate.toUnits}`,
    );
    return this.nats.send('commerce', 'po.purchaseOrders.changeExchangeRate', { id, ...dto });
  }
  // Sets the rate from another of the supplier's currencies into the PO currency
  async setConversionRate(id: string, dto: SetPurchaseOrderConversionRateDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.setConversionRate — id: ${id}, currency: ${dto.currencyCode}`);
    return this.nats.send('commerce', 'po.purchaseOrders.setConversionRate', { id, ...dto });
  }
  // Cancels what a schedule line of a purchase order past its draft still has open
  cancelScheduleLine(id: string, itemId: string, scheduleLineId: string): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchaseOrders.items.scheduleLines.cancel — id: ${id}, itemId: ${itemId}, scheduleLineId: ${scheduleLineId}`,
    );
    return this.nats.send('commerce', 'po.purchaseOrders.items.scheduleLines.cancel', { id, itemId, scheduleLineId });
  }
  // Emails the purchase order with its PDF to the supplier, sending a draft or approved one first; a draft that has to
  // wait for approval is not emailed, and neither is one already waiting
  async sendEmail(id: string, dto: SendPurchaseOrderEmailDto, orgId: string): Promise<SuccessResponseDto> {
    const current = await this.findPurchaseOrder(id);
    this.documents.assertEmailable(current);
    if (PoPurchaseOrdersGatewayService.UNSENT_STATUSES.includes(current.status)) await this.send(id, orgId);
    const [po, items] = await Promise.all([this.findPurchaseOrder(id), this.findItems(id)]);
    if (po.status === PurchaseOrderStatusValues.PENDING_APPROVAL) {
      return {
        success: true,
        message: `Purchase order "${po.poNumber}" is waiting for approval; email it once it is approved and sent.`,
      };
    }
    const recipientEmail = await this.documents.email(po, items, {
      recipient: dto.email,
      withoutInvoice: await this.supplyTotals.isWithoutInvoice(orgId, 'po.purchaseOrders.supplyTotals', po),
    });

    this.logger.log(`po.purchaseOrders.sendEmail — id: ${id}, recipient: ${recipientEmail}`);
    return { success: true, message: `Purchase order "${po.poNumber}" emailed to ${recipientEmail}.` };
  }
  // Returns a purchase order's delivery costs
  findDeliveryCosts(id: string): Promise<PurchaseOrderDeliveryCostsResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.deliveryCosts', { id });
  }
  // What a new line of an item starts with on a purchase order: the supplier's unit, price, scheme and delivery
  findItemDefaults(
    id: string,
    query: PurchaseOrderItemDefaultsQueryDto,
  ): Promise<PurchaseOrderItemDefaultsResponseDto> {
    this.logger.log(`po.purchaseOrders.itemDefaults — id: ${id}, inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.itemDefaults', { id, ...query });
  }
  // Removes a line item from a purchase order
  async removeItem(id: string, itemId: string, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.removeItem — id: ${id}, itemId: ${itemId}`);
    const supply = await this.internalSupplyOf(id, orgId);
    return this.nats.send('commerce', 'po.purchaseOrders.removeItem', {
      id,
      itemId,
      ...(supply.internalSupply ? { internalSupply: supply.internalSupply } : {}),
    });
  }
  // Removes a delivery cost from a purchase order
  removeDeliveryCost(id: string, costId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.remove — id: ${id}, costId: ${costId}`);
    return this.nats.send('commerce', 'po.purchaseOrders.deliveryCosts.remove', { purchaseOrderId: id, id: costId });
  }
  // Takes a schedule line off a draft purchase order
  removeScheduleLine(id: string, itemId: string, scheduleLineId: string): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchaseOrders.items.scheduleLines.remove — id: ${id}, itemId: ${itemId}, scheduleLineId: ${scheduleLineId}`,
    );
    return this.nats.send('commerce', 'po.purchaseOrders.items.scheduleLines.remove', { id, itemId, scheduleLineId });
  }
  // Marks a purchase order delivery completed — no further receipts expected
  async completeDelivery(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.completeDelivery — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.completeDelivery', { id });
  }
  // Renders the purchase order as a PDF for download
  async downloadPdf(id: string, orgId: string): Promise<PurchaseOrderPdf> {
    this.logger.log(`po.purchaseOrders.downloadPdf — id: ${id}`);
    const [po, items] = await Promise.all([this.findPurchaseOrder(id), this.findItems(id)]);
    return this.documents.renderPdf(
      po,
      items,
      await this.supplyTotals.isWithoutInvoice(orgId, 'po.purchaseOrders.supplyTotals', po),
    );
  }
  // Returns inventory item IDs for a purchase order
  async findItemIds(id: string): Promise<string[]> {
    this.logger.log(`po.purchaseOrders.itemIds — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.itemIds', { id });
  }
  // A purchase order's currency and, when it is to one of our sites, both sites, which a change to its lines is priced
  // with
  private async internalSupplyOf(
    id: string,
    orgId: string,
  ): Promise<{
    currencyCode: string;
    internalSupply?: { receivingSite: SiteTaxContext | undefined; supplyingSite: SiteTaxContext | undefined };
  }> {
    const po = await this.nats.send<{ siteId: string; supplyingSiteId: string | null; currencyCode: string }>(
      'commerce',
      'po.purchaseOrders.findSupplySites',
      { id },
    );
    if (po.supplyingSiteId === null) return { currencyCode: po.currencyCode };
    const contexts = await this.siteTaxContexts.require(orgId, [po.siteId, po.supplyingSiteId]);
    return {
      currencyCode: po.currencyCode,
      internalSupply: { receivingSite: contexts.get(po.siteId), supplyingSite: contexts.get(po.supplyingSiteId) },
    };
  }

  // Returns one purchase order as the service answers it, without names
  private findPurchaseOrder(id: string): Promise<UnnamedPurchaseOrderDetail> {
    this.logger.log(`po.purchaseOrders.findById — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.findById', { id });
  }
  // Returns every line of a purchase order
  private findItems(id: string): Promise<PurchaseOrderItemResponseDto[]> {
    this.logger.log(`po.purchaseOrders.items — id: ${id}`);
    return this.nats.send('commerce', 'po.purchaseOrders.items', { id });
  }
}
