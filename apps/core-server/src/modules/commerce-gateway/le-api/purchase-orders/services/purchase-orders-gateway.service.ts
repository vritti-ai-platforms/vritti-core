import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { GoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-response.dto';
import type { GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import type { InboundDeliveryResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-response.dto';
import type { InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import type { AddPurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/add-purchase-order-item.dto';
import type { ChangePurchaseOrderExchangeRateDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import type { ChangePurchaseOrderSupplierDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import type { LeCreatePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/le-create-purchase-order.dto';
import type {
  AddPurchaseOrderDeliveryCostDto,
  SetDeliveryCostReceiptPayeeDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '@commerce/purchase-orders/dto/request/purchase-order-delivery-cost.dto';
import type { PurchaseOrderItemDefaultsQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-item-defaults-query.dto';
import type { ReceivePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/receive-purchase-order.dto';
import type { RejectPurchaseOrderDto } from '@commerce/purchase-orders/dto/request/reject-purchase-order.dto';
import type { SendPurchaseOrderEmailDto } from '@commerce/purchase-orders/dto/request/send-purchase-order-email.dto';
import type { SetPurchaseOrderConversionRateDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import type { SetPurchaseOrderItemControlsDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-item-controls.dto';
import type { SetPurchaseOrderSupplierContactDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-supplier-contact.dto';
import type { UpdatePurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-item.dto';
import type { UpdatePurchaseOrderNotesDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-notes.dto';
import type { UpdatePurchaseOrderTaxDateDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import type { CreatedPurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/created-purchase-order-item-response.dto';
import type { LePurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/le-purchase-order-detail-response.dto';
import type { LePurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/le-purchase-order-table-response.dto';
import type { PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import type { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import type { PurchaseOrderItemDefaultsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-defaults-response.dto';
import type { PurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-response.dto';
import type {
  PurchaseOrderItemTableResponseDto,
  PurchaseOrderItemTableRowResponseDto,
} from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import type { PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import {
  type PurchaseOrderResponseDto,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
} from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import type { PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import type { PurchaseOrderSupplyCostResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import {
  PurchaseOrderDocumentsService,
  type PurchaseOrderPdf,
} from '@commerce/purchase-orders/services/purchase-order-documents.service';
import { PurchaseOrderSupplyTotalsService } from '@commerce/purchase-orders/services/purchase-order-supply-totals.service';
import {
  PurchaseNamesService,
  type UnnamedPurchaseOrderDetail,
} from '@commerce/purchases/services/purchase-names.service';
import type { PurchaseOrderBillingSummaryResponseDto } from '@commerce/supplier-billing/dto/response/purchase-order-billing-summary-response.dto';
import type { SupplierBillingResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import type { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { type SiteTaxContext, SiteTaxContextService } from '@/owner-names/site-tax-context.service';

@Injectable()
export class LePurchaseOrdersGatewayService {
  private readonly logger = new Logger(LePurchaseOrdersGatewayService.name);

  private static readonly UNSENT_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.DRAFT,
    PurchaseOrderStatusValues.APPROVED,
  ];

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteTaxContexts: SiteTaxContextService,
    private readonly tableStateService: TableStateService,
    private readonly documents: PurchaseOrderDocumentsService,
    private readonly supplyTotals: PurchaseOrderSupplyTotalsService,
    private readonly ownerNames: OwnerNameService,
    private readonly purchaseNames: PurchaseNamesService,
  ) {}

  // Creates a purchase order at one of the legal entity's sites
  create(dto: LeCreatePurchaseOrderDto): Promise<CreateResponseDto<PurchaseOrderResponseDto>> {
    this.logger.log(`le.purchaseOrders.create — supplier: ${dto.supplierId}, site: ${dto.siteId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.create', dto);
  }

  // Adds a line item to a purchase order
  async addItem(
    id: string,
    dto: AddPurchaseOrderItemDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedPurchaseOrderItemResponseDto>> {
    this.logger.log(`le.purchaseOrders.addItem — id: ${id}, inventoryItemId: ${dto.inventoryItemId}`);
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
    return this.nats.send('commerce', 'le.purchaseOrders.addItem', {
      purchaseOrderId: id,
      ...dto,
      unitPrice,
      ...(supply.internalSupply ? { internalSupply: supply.internalSupply } : {}),
    });
  }

  // Drafts a goods receipt of a confirmed purchase order's open lines through a delivery created behind it
  async receive(id: string, dto: ReceivePurchaseOrderDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`le.purchaseOrders.receive — id: ${id}, received: ${dto.receivedDate}`);
    return this.nats.send('commerce', 'le.purchaseOrders.receive', { id, ...dto });
  }

  // Adds a delivery cost to a purchase order
  addDeliveryCost(id: string, dto: AddPurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.deliveryCosts.add — id: ${id}, category: ${dto.category}`);
    return this.nats.send('commerce', 'le.purchaseOrders.deliveryCosts.add', { purchaseOrderId: id, ...dto });
  }
  // Updates a line item on a purchase order
  async updateItem(
    id: string,
    itemId: string,
    dto: UpdatePurchaseOrderItemDto,
    orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.updateItem — id: ${id}, itemId: ${itemId}`);
    const supply = await this.internalSupplyOf(id, orgId);
    return this.nats.send('commerce', 'le.purchaseOrders.updateItem', {
      purchaseOrderId: id,
      itemId,
      ...dto,
      ...(supply.internalSupply ? { internalSupply: supply.internalSupply } : {}),
    });
  }

  // Changes how a line of a purchase order is delivered and invoiced
  setItemControls(id: string, itemId: string, dto: SetPurchaseOrderItemControlsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.setItemControls — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.setItemControls', { ...dto, id, itemId });
  }

  // Updates purchase order notes
  async updateNotes(id: string, dto: UpdatePurchaseOrderNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.updateNotes — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.updateNotes', { id, notes: dto.notes ?? null });
  }

  // Changes a delivery cost of a purchase order
  updateDeliveryCost(id: string, costId: string, dto: UpdatePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.deliveryCosts.update — id: ${id}, costId: ${costId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.deliveryCosts.update', {
      purchaseOrderId: id,
      id: costId,
      ...dto,
    });
  }

  // Works a purchase order's delivery costs out again after what an item was missing was added
  workOutDeliveryCostsAgain(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.deliveryCosts.workOutAgain — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.deliveryCosts.workOutAgain', { id });
  }

  // Names who is paid what a goods receipt took of a delivery cost
  setDeliveryCostReceiptPayee(
    id: string,
    receiptId: string,
    dto: SetDeliveryCostReceiptPayeeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.deliveryCosts.setReceiptPayee — id: ${id}, receiptId: ${receiptId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.deliveryCosts.setReceiptPayee', {
      purchaseOrderId: id,
      receiptId,
      ...dto,
    });
  }
  // Sets a purchase order's tax date and moves the lines that follow it
  async updateTaxDate(id: string, dto: UpdatePurchaseOrderTaxDateDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.updateTaxDate — id: ${id}, date: ${dto.taxDate}`);
    return this.nats.send('commerce', 'le.purchaseOrders.updateTaxDate', { id, ...dto });
  }

  // Confirms a purchase order its supplier has accepted
  confirm(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.updateStatus — id: ${id}, status: CONFIRMED`);
    return this.nats.send('commerce', 'le.purchaseOrders.updateStatus', { id, status: 'CONFIRMED' });
  }

  // Cancels a purchase order nothing is received against
  cancel(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.updateStatus — id: ${id}, status: CANCELLED`);
    return this.nats.send('commerce', 'le.purchaseOrders.updateStatus', { id, status: 'CANCELLED' });
  }

  // Moves a draft purchase order to another supplier, resolving a new currency against the legal entity's
  changeSupplier(id: string, dto: ChangePurchaseOrderSupplierDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.changeSupplier — id: ${id}, supplier: ${dto.supplierId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.changeSupplier', { id, ...dto });
  }

  // Changes the exchange rate of a purchase order in another currency than the legal entity's
  changeExchangeRate(id: string, dto: ChangePurchaseOrderExchangeRateDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `le.purchaseOrders.changeExchangeRate — id: ${id}, rate: ${dto.exchangeRate.fromUnits}:${dto.exchangeRate.toUnits}`,
    );
    return this.nats.send('commerce', 'le.purchaseOrders.changeExchangeRate', { id, ...dto });
  }

  // Sets the rate from another of the supplier's currencies into the PO currency
  async setConversionRate(id: string, dto: SetPurchaseOrderConversionRateDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.setConversionRate — id: ${id}, currency: ${dto.currencyCode}`);
    return this.nats.send('commerce', 'le.purchaseOrders.setConversionRate', { id, ...dto });
  }

  // Sets a draft purchase order's supplier contact from the supplier's contacts, emails, phones and addresses
  setSupplierContact(id: string, dto: SetPurchaseOrderSupplierContactDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.setSupplierContact — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.setSupplierContact', { id, ...dto });
  }

  // Sends a draft purchase order, for approval first when its supplier's terms ask for it, or an approved one; a PO to
  // one of our sites goes with both sites' tax context, as confirming it places the supplying site's order
  async send(id: string, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.send — id: ${id}`);
    const po = await this.findPurchaseOrder(id);
    if (po.supplyingSiteId === null) return this.nats.send('commerce', 'le.purchaseOrders.send', { id });
    const contexts = await this.siteTaxContexts.require(orgId, [po.siteId, po.supplyingSiteId]);
    return this.nats.send('commerce', 'le.purchaseOrders.send', {
      id,
      internalSupply: { receivingSite: contexts.get(po.siteId), supplyingSite: contexts.get(po.supplyingSiteId) },
    });
  }

  // Approves a purchase order waiting for approval
  approve(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.approve — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.approve', { id });
  }

  // Rejects a purchase order waiting for approval back to draft with a reason
  reject(id: string, dto: RejectPurchaseOrderDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.reject — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.reject', { id, ...dto });
  }

  // Moves an approved purchase order back to draft so it can be changed
  backToDraft(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.backToDraft — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.backToDraft', { id });
  }

  // Cancels what a schedule line of a purchase order past its draft still has open
  cancelScheduleLine(id: string, itemId: string, scheduleLineId: string): Promise<SuccessResponseDto> {
    this.logger.log(
      `le.purchaseOrders.items.scheduleLines.cancel — id: ${id}, itemId: ${itemId}, scheduleLineId: ${scheduleLineId}`,
    );
    return this.nats.send('commerce', 'le.purchaseOrders.items.scheduleLines.cancel', { id, itemId, scheduleLineId });
  }

  // Marks a purchase order delivery completed — no further receipts expected
  async completeDelivery(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.completeDelivery — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.completeDelivery', { id });
  }

  // Emails the purchase order with its PDF to the supplier, sending a draft or approved one first; a draft that has to
  // wait for approval is not emailed, and neither is one already waiting
  async sendEmail(id: string, dto: SendPurchaseOrderEmailDto, orgId: string): Promise<SuccessResponseDto> {
    const current = await this.findPurchaseOrder(id);
    this.documents.assertEmailable(current);
    if (LePurchaseOrdersGatewayService.UNSENT_STATUSES.includes(current.status)) await this.send(id, orgId);
    const [po, items] = await Promise.all([this.findPurchaseOrder(id), this.findItems(id)]);
    if (po.status === PurchaseOrderStatusValues.PENDING_APPROVAL) {
      return {
        success: true,
        message: `Purchase order "${po.poNumber}" is waiting for approval; email it once it is approved and sent.`,
      };
    }
    const recipientEmail = await this.documents.email(po, items, {
      recipient: dto.email,
      withoutInvoice: await this.supplyTotals.isWithoutInvoice(orgId, 'le.purchaseOrders.supplyTotals', po),
    });

    this.logger.log(`le.purchaseOrders.sendEmail — id: ${id}, recipient: ${recipientEmail}`);
    return { success: true, message: `Purchase order "${po.poNumber}" emailed to ${recipientEmail}.` };
  }

  // Returns one purchase order with its site named and the names of who asked to send, approved and last rejected it
  async findById(id: string, orgId: string): Promise<LePurchaseOrderDetailResponseDto> {
    const [sited] = await this.ownerNames.withSiteNames(orgId, [await this.findPurchaseOrder(id)]);
    return this.purchaseNames.withOrderApprovalNames(orgId, sited);
  }

  // Returns the purchase orders of the legal entity's sites with site names
  async findForTable(userId: string, orgId: string): Promise<LePurchaseOrderTableResponseDto> {
    this.logger.log('le.purchaseOrders.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-le-purchase-orders');
    const { result, count } = await this.nats.send<{ result: PurchaseOrderResponseDto[]; count: number }>(
      'commerce',
      'le.purchaseOrders.table',
      state,
    );
    const totalled = await this.supplyTotals.withSupplyTotals(orgId, 'le.purchaseOrders.supplyTotals', result);
    return { result: await this.ownerNames.withSiteNames(orgId, totalled), count, state, activeViewId };
  }

  // Returns line items table for a purchase order using persisted table state
  async findItemsTable(id: string, userId: string): Promise<PurchaseOrderItemTableResponseDto> {
    this.logger.log(`le.purchaseOrders.itemsTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-order-${id}-items`,
    );
    const { result, count } = await this.nats.send<{ result: PurchaseOrderItemTableRowResponseDto[]; count: number }>(
      'commerce',
      'le.purchaseOrders.itemsTable',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the goods receipts counted against a purchase order, for the data table
  async findGoodsReceiptTable(id: string, userId: string): Promise<GoodsReceiptTableResponseDto> {
    this.logger.log(`le.purchaseOrders.goodsReceipts — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-order-${id}-goods-receipts`,
    );
    const { result, count } = await this.nats.send<{ result: GoodsReceiptResponseDto[]; count: number }>(
      'commerce',
      'le.purchaseOrders.goodsReceipts',
      { purchaseOrderId: id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the inbound deliveries carrying a line of a purchase order, for the data table
  async findInboundDeliveryTable(id: string, userId: string): Promise<InboundDeliveryTableResponseDto> {
    this.logger.log(`le.purchaseOrders.inboundDeliveries — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-order-${id}-inbound-deliveries`,
    );
    const { result, count } = await this.nats.send<{ result: InboundDeliveryResponseDto[]; count: number }>(
      'commerce',
      'le.purchaseOrders.inboundDeliveries',
      { purchaseOrderId: id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the invoices with a line invoicing a purchase order for the data table
  async findInvoicesTable(
    purchaseOrderId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierBillingTableResponseDto> {
    this.logger.log(`le.purchaseOrders.billing.table — purchaseOrderId: ${purchaseOrderId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-order-${purchaseOrderId}-invoices`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierBillingResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'le.purchaseOrders.billing.table', { purchaseOrderId, ...state });
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns a purchase order's delivery costs
  findDeliveryCosts(id: string): Promise<PurchaseOrderDeliveryCostsResponseDto> {
    this.logger.log(`le.purchaseOrders.deliveryCosts — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.deliveryCosts', { id });
  }
  // What a new line of an item starts with on a purchase order: the supplier's unit, price, scheme and delivery
  findItemDefaults(
    id: string,
    query: PurchaseOrderItemDefaultsQueryDto,
  ): Promise<PurchaseOrderItemDefaultsResponseDto> {
    this.logger.log(`le.purchaseOrders.itemDefaults — id: ${id}, inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.itemDefaults', { id, ...query });
  }

  // Returns inventory item IDs for a purchase order
  async findItemIds(id: string): Promise<string[]> {
    this.logger.log(`le.purchaseOrders.itemIds — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.itemIds', { id });
  }

  // Returns the schedule lines of a purchase order line with the purchases they order for and how far each is filled
  findScheduleLines(id: string, itemId: string): Promise<PurchaseOrderScheduleLineResponseDto[]> {
    this.logger.log(`le.purchaseOrders.items.scheduleLines — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.items.scheduleLines', { id, itemId });
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoice lines, grouped by order line
  findProblems(id: string): Promise<PurchaseOrderProblemsResponseDto> {
    this.logger.log(`le.purchaseOrders.problems — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.problems', { id });
  }

  // Returns what a purchase order's goods cost the site of ours that supplies them when no invoice follows, or that its
  // own prices stand
  async findSupplyCost(id: string, orgId: string): Promise<PurchaseOrderSupplyCostResponseDto> {
    this.logger.log(`le.purchaseOrders.supplyCost — id: ${id}`);
    const { internalSupply } = await this.internalSupplyOf(id, orgId);
    return this.nats.send('commerce', 'le.purchaseOrders.supplyCost', {
      id,
      ...(internalSupply ? { internalSupply } : {}),
    });
  }

  // Rolls a purchase order's invoices up into counts and the share of the due quantity invoiced
  findInvoicesSummary(purchaseOrderId: string): Promise<PurchaseOrderBillingSummaryResponseDto> {
    this.logger.log(`le.purchaseOrders.billing.summary — purchaseOrderId: ${purchaseOrderId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.billing.summary', { purchaseOrderId });
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  findCounts(id: string): Promise<PurchaseOrderCountsResponseDto> {
    this.logger.log(`le.purchaseOrders.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.findCounts', { id });
  }

  // Renders the purchase order as a PDF for download
  async downloadPdf(id: string, orgId: string): Promise<PurchaseOrderPdf> {
    this.logger.log(`le.purchaseOrders.downloadPdf — id: ${id}`);
    const [po, items] = await Promise.all([this.findPurchaseOrder(id), this.findItems(id)]);
    return this.documents.renderPdf(
      po,
      items,
      await this.supplyTotals.isWithoutInvoice(orgId, 'le.purchaseOrders.supplyTotals', po),
    );
  }

  // Deletes a purchase order by ID
  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.delete', { id });
  }

  // Removes a line item from a purchase order
  async removeItem(id: string, itemId: string, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.removeItem — id: ${id}, itemId: ${itemId}`);
    const supply = await this.internalSupplyOf(id, orgId);
    return this.nats.send('commerce', 'le.purchaseOrders.removeItem', {
      id,
      itemId,
      ...(supply.internalSupply ? { internalSupply: supply.internalSupply } : {}),
    });
  }

  // Removes a delivery cost from a purchase order
  removeDeliveryCost(id: string, costId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.deliveryCosts.remove — id: ${id}, costId: ${costId}`);
    return this.nats.send('commerce', 'le.purchaseOrders.deliveryCosts.remove', { purchaseOrderId: id, id: costId });
  }
  // Takes a schedule line off a draft purchase order
  removeScheduleLine(id: string, itemId: string, scheduleLineId: string): Promise<SuccessResponseDto> {
    this.logger.log(
      `le.purchaseOrders.items.scheduleLines.remove — id: ${id}, itemId: ${itemId}, scheduleLineId: ${scheduleLineId}`,
    );
    return this.nats.send('commerce', 'le.purchaseOrders.items.scheduleLines.remove', { id, itemId, scheduleLineId });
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
      'le.purchaseOrders.findSupplySites',
      { id },
    );
    if (po.supplyingSiteId === null) return { currencyCode: po.currencyCode };
    const contexts = await this.siteTaxContexts.require(orgId, [po.siteId, po.supplyingSiteId]);
    return {
      currencyCode: po.currencyCode,
      internalSupply: { receivingSite: contexts.get(po.siteId), supplyingSite: contexts.get(po.supplyingSiteId) },
    };
  }

  // Returns one purchase order
  private findPurchaseOrder(id: string): Promise<UnnamedPurchaseOrderDetail> {
    this.logger.log(`le.purchaseOrders.findById — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.findById', { id });
  }

  // Returns every line of a purchase order
  private findItems(id: string): Promise<PurchaseOrderItemResponseDto[]> {
    this.logger.log(`le.purchaseOrders.items — id: ${id}`);
    return this.nats.send('commerce', 'le.purchaseOrders.items', { id });
  }
}
