import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { GoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-response.dto';
import type { GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import type { InboundDeliveryResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-response.dto';
import type { InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import type { ReceivePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/receive-purchase-order.dto';
import type { PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import type { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import type { PurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-detail-response.dto';
import type { PurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-response.dto';
import type {
  PurchaseOrderItemTableResponseDto,
  PurchaseOrderItemTableRowResponseDto,
} from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import type { PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import { type PurchaseOrderResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import type { PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import type { PurchaseOrderSupplyCostResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import type { PurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-table-response.dto';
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
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { SiteTaxContextService } from '@/owner-names/site-tax-context.service';

@Injectable()
export class PurchaseOrdersGatewayService {
  private readonly logger = new Logger(PurchaseOrdersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteTaxContexts: SiteTaxContextService,
    private readonly tableStateService: TableStateService,
    private readonly documents: PurchaseOrderDocumentsService,
    private readonly supplyTotals: PurchaseOrderSupplyTotalsService,
    private readonly ownerNames: OwnerNameService,
    private readonly purchaseNames: PurchaseNamesService,
  ) {}

  // Drafts a goods receipt of a confirmed purchase order's open lines through a delivery created behind it
  async receive(id: string, dto: ReceivePurchaseOrderDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`site.purchaseOrders.receive — id: ${id}, received: ${dto.receivedDate}`);
    return this.nats.send('commerce', 'site.purchaseOrders.receive', { id, ...dto });
  }

  // Marks a purchase order delivery completed — no further receipts expected
  async completeDelivery(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchaseOrders.completeDelivery — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.completeDelivery', { id });
  }

  // Returns one purchase order with the names of who asked to send, approved and last rejected it
  async findById(id: string, orgId: string): Promise<PurchaseOrderDetailResponseDto> {
    return this.purchaseNames.withOrderApprovalNames(orgId, await this.findPurchaseOrder(id));
  }

  // Returns paginated purchase orders for the data table
  async findForTable(userId: string, orgId: string): Promise<PurchaseOrderTableResponseDto> {
    this.logger.log('site.purchaseOrders.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-purchase-orders');

    const { result, count } = await this.nats.send<{ result: PurchaseOrderResponseDto[]; count: number }>(
      'commerce',
      'site.purchaseOrders.table',
      state,
    );

    return {
      result: await this.supplyTotals.withSupplyTotals(orgId, 'site.purchaseOrders.supplyTotals', result),
      count,
      state,
      activeViewId,
    };
  }

  // Returns line items table for a purchase order using persisted table state
  async findItemsTable(id: string, userId: string): Promise<PurchaseOrderItemTableResponseDto> {
    this.logger.log(`site.purchaseOrders.itemsTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-purchase-order-${id}-items`,
    );
    const { result, count } = await this.nats.send<{ result: PurchaseOrderItemTableRowResponseDto[]; count: number }>(
      'commerce',
      'site.purchaseOrders.itemsTable',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the goods receipts counted against a purchase order, for the data table
  async findGoodsReceiptTable(id: string, userId: string): Promise<GoodsReceiptTableResponseDto> {
    this.logger.log(`site.purchaseOrders.goodsReceipts — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-purchase-order-${id}-goods-receipts`,
    );
    const { result, count } = await this.nats.send<{ result: GoodsReceiptResponseDto[]; count: number }>(
      'commerce',
      'site.purchaseOrders.goodsReceipts',
      { purchaseOrderId: id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns the inbound deliveries carrying a line of a purchase order, for the data table
  async findInboundDeliveryTable(id: string, userId: string): Promise<InboundDeliveryTableResponseDto> {
    this.logger.log(`site.purchaseOrders.inboundDeliveries — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-order-${id}-inbound-deliveries`,
    );
    const { result, count } = await this.nats.send<{ result: InboundDeliveryResponseDto[]; count: number }>(
      'commerce',
      'site.purchaseOrders.inboundDeliveries',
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
    this.logger.log(`site.purchaseOrders.billing.table — purchaseOrderId: ${purchaseOrderId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-order-${purchaseOrderId}-invoices`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierBillingResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'site.purchaseOrders.billing.table', { purchaseOrderId, ...state });
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns a purchase order's delivery costs
  findDeliveryCosts(id: string): Promise<PurchaseOrderDeliveryCostsResponseDto> {
    this.logger.log(`site.purchaseOrders.deliveryCosts — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.deliveryCosts', { id });
  }

  // Returns inventory item IDs for a purchase order
  async findItemIds(id: string): Promise<string[]> {
    this.logger.log(`site.purchaseOrders.itemIds — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.itemIds', { id });
  }

  // Returns the schedule lines of a purchase order line with the purchases they order for and how far each is filled
  findScheduleLines(id: string, itemId: string): Promise<PurchaseOrderScheduleLineResponseDto[]> {
    this.logger.log(`site.purchaseOrders.items.scheduleLines — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchaseOrders.items.scheduleLines', { id, itemId });
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoice lines, grouped by order line
  findProblems(id: string): Promise<PurchaseOrderProblemsResponseDto> {
    this.logger.log(`site.purchaseOrders.problems — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.problems', { id });
  }

  // Returns what a purchase order's goods cost the site of ours that supplies them when no invoice follows, or that its
  // own prices stand
  async findSupplyCost(id: string, orgId: string): Promise<PurchaseOrderSupplyCostResponseDto> {
    this.logger.log(`site.purchaseOrders.supplyCost — id: ${id}`);
    const po = await this.nats.send<{ siteId: string; supplyingSiteId: string | null }>(
      'commerce',
      'site.purchaseOrders.findSupplySites',
      { id },
    );
    if (po.supplyingSiteId === null) return this.nats.send('commerce', 'site.purchaseOrders.supplyCost', { id });
    const contexts = await this.siteTaxContexts.require(orgId, [po.siteId, po.supplyingSiteId]);
    return this.nats.send('commerce', 'site.purchaseOrders.supplyCost', {
      id,
      internalSupply: { receivingSite: contexts.get(po.siteId), supplyingSite: contexts.get(po.supplyingSiteId) },
    });
  }

  // Rolls a purchase order's invoices up into counts and the share of the due quantity invoiced
  findInvoicesSummary(purchaseOrderId: string): Promise<PurchaseOrderBillingSummaryResponseDto> {
    this.logger.log(`site.purchaseOrders.billing.summary — purchaseOrderId: ${purchaseOrderId}`);
    return this.nats.send('commerce', 'site.purchaseOrders.billing.summary', { purchaseOrderId });
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  findCounts(id: string): Promise<PurchaseOrderCountsResponseDto> {
    this.logger.log(`site.purchaseOrders.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.findCounts', { id });
  }

  // Renders the purchase order as a PDF for download
  async downloadPdf(id: string, orgId: string): Promise<PurchaseOrderPdf> {
    this.logger.log(`site.purchaseOrders.downloadPdf — id: ${id}`);
    const [po, items] = await Promise.all([this.findPurchaseOrder(id), this.findItems(id)]);
    return this.documents.renderPdf(
      po,
      items,
      await this.supplyTotals.isWithoutInvoice(orgId, 'site.purchaseOrders.supplyTotals', po),
    );
  }

  // Returns one purchase order as the service answers it, without names
  private findPurchaseOrder(id: string): Promise<UnnamedPurchaseOrderDetail> {
    this.logger.log(`site.purchaseOrders.findById — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.findById', { id });
  }

  // Returns every line of a purchase order
  private findItems(id: string): Promise<PurchaseOrderItemResponseDto[]> {
    this.logger.log(`site.purchaseOrders.items — id: ${id}`);
    return this.nats.send('commerce', 'site.purchaseOrders.items', { id });
  }
}
