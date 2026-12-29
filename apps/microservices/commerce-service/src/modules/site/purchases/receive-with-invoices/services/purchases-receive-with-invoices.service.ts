import type { GoodsReceiptLineRow } from '@domain/goods-receipt-lines/repositories/goods-receipt-lines.repository';
import { GoodsReceiptLinesDomainService } from '@domain/goods-receipt-lines/services/goods-receipt-lines.service';
import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { LocationsDomainService } from '@domain/locations/services/locations.service';
import { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type {
  ReceiveWithInvoiceDto,
  ReceiveWithInvoiceLineDto,
} from '@domain/purchases/dto/request/receive-with-invoice.dto';
import type { ReceiveWithInvoiceOpenLinesQueryDto } from '@domain/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import type { UpdateReceiveWithInvoiceDto } from '@domain/purchases/dto/request/update-receive-with-invoice.dto';
import type { CreateSupplierBillingDto } from '@domain/supplier-billing/dto/request/create-supplier-billing.dto';
import type { UpdateSupplierBillingDto } from '@domain/supplier-billing/dto/request/update-supplier-billing.dto';
import type { SupplierBillingRow } from '@domain/supplier-billing/repositories/supplier-billing.repository';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import type { InvoiceForLines } from '@domain/supplier-billing/services/supplier-billing-lines.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  type InventoryTracking,
  InventoryTrackingValues,
  invoicedWithGoods,
  ordersFirst,
  PurchaseOrderStatusValues,
  PurchaseStatusValues,
  receivedWithInvoice,
  SupplierBillingLineTypeValues,
  SupplierBillingStatusValues,
  UomSizeKindValues,
} from '@/db/schema';
import { GoodsReceiptsPostService } from '@/modules/site/goods-receipts/root/services/goods-receipts-post.service';
import {
  type DirectOrderLine,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { SupplierBillingService } from '@/modules/site/suppliers/billing/root/services/supplier-billing.service';
import {
  ReceiveWithInvoiceDetailDto,
  ReceiveWithInvoiceDetailLineDto,
} from '../dto/entity/receive-with-invoice-detail.dto';
import { ReceiveWithInvoiceOpenLineDto } from '../dto/entity/receive-with-invoice-open-line.dto';
import {
  type ReceiveWithInvoiceDocuments,
  ReceiveWithInvoiceDocumentsService,
  type ReceiveWithInvoiceLinePlan,
  type ReceiveWithInvoiceLot,
  type ReceiveWithInvoicePlan,
} from './receive-with-invoice-documents.service';

export interface ReceiveWithInvoiceSite {
  siteId: string;
  leCurrencyCode: string;
}

interface ReceivedItem {
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  tracking: InventoryTracking;
  primaryPerUnit: Decimal;
}

interface ReceivableSources {
  allocations: OrderingAllocationRow[];
  orderLines: PurchaseOrderItemRow[];
  orders: PurchaseOrderRow[];
}

type SiteSupplierBillingRow = SupplierBillingRow & { siteId: string };

@Injectable()
export class PurchasesReceiveWithInvoicesService {
  private readonly logger = new Logger(PurchasesReceiveWithInvoicesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly deliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly goodsReceiptsService: GoodsReceiptsDomainService,
    private readonly receiptLinesService: GoodsReceiptLinesDomainService,
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly holdsService: SupplierBillingHoldsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly locationsService: LocationsDomainService,
    private readonly paymentTermsService: PaymentTermsDomainService,
    private readonly paymentTermRulesService: PaymentTermRulesDomainService,
    private readonly supplierBillingService: SupplierBillingService,
    private readonly postService: GoodsReceiptsPostService,
    private readonly progressService: PurchaseProgressService,
    private readonly invoiceDocumentsService: ReceiveWithInvoiceDocumentsService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Drafts a supplier's invoice entered with its goods: one confirmed PO in its currency at its prices for the released
  // direct purchase allocations it receives, across purchases, a delivery created behind the invoice for those and the
  // confirmed PO lines invoiced with the goods it receives, a draft receipt of it and one draft invoice on those
  // orders' payment term whose lines name what the receipt puts away, all in one transaction
  async create(
    dto: ReceiveWithInvoiceDto,
    site: ReceiveWithInvoiceSite,
  ): Promise<CreateResponseDto<{ supplierBillingId: string }>> {
    const plan = await this.planReceiveWithInvoice(dto, site);
    const invoiceId = await this.database.runInTransaction(async () => {
      const { data: invoice } = await this.supplierBillingService.create(this.invoiceHeaderOf(dto), {
        siteId: site.siteId,
        leCurrencyCode: site.leCurrencyCode,
      });
      await this.buildDocuments(invoice, dto, plan, site.leCurrencyCode);
      await this.supplierBillingService.followOrderPaymentTerm(invoice);
      return invoice.id;
    });
    this.logger.log(`purchases.receiveWithInvoices.create — ${dto.documentNumber}, lines: ${plan.lines.length}`);
    return {
      success: true,
      message: `Invoice "${dto.documentNumber}" drafted with its goods.`,
      data: { supplierBillingId: invoiceId },
    };
  }

  // Replaces a draft Receive with Invoice: its header changes and its receipt, delivery, direct PO and invoice lines are
  // drafted again from the invoice and it follows its orders' payment term, in one transaction; the supplier and currency
  // stay
  async update(dto: UpdateReceiveWithInvoiceDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const invoice = await this.findDraftReceiveWithInvoiceOrThrow(dto.invoiceId);
    this.assertSameSupplierAndCurrency(invoice, dto);
    const documents = await this.invoiceDocumentsService.findDocuments(invoice.id);
    const plan = await this.planReceiveWithInvoice(dto, { siteId: invoice.siteId, leCurrencyCode });
    const header: UpdateSupplierBillingDto = {
      id: invoice.id,
      documentNumber: dto.documentNumber,
      documentDate: dto.documentDate,
      taxDate: dto.taxDate ?? dto.documentDate,
      notes: dto.notes,
      exchangeRate: this.purchaseOrdersService.resolveExchangeRateOrThrow(
        invoice.currencyCode,
        leCurrencyCode,
        dto.exchangeRate,
      ),
    };
    await this.invoicesService.assertUpdatable(invoice, header, leCurrencyCode);
    if (invoice.paymentTermId === null) {
      throw new BadRequestException({
        label: 'Nothing Owed',
        detail: `Invoice "${invoice.documentNumber}" is between sites of one of our companies; it has no payment term.`,
      });
    }
    const paymentTerm = await this.paymentTermsService.findByIdOrThrow(invoice.paymentTermId);
    const dueDate = await this.paymentTermRulesService.findFinalDueDate(paymentTerm, dto.documentDate);

    await this.database.runInTransaction(async () => {
      await this.invoiceDocumentsService.remove(invoice, documents, true);
      await this.invoicesService.update(invoice, header, dueDate);
      await this.buildDocuments({ ...invoice, documentNumber: dto.documentNumber }, dto, plan, leCurrencyCode);
      await this.supplierBillingService.followOrderPaymentTerm({
        ...invoice,
        documentNumber: dto.documentNumber,
        documentDate: dto.documentDate,
      });
    });
    this.logger.log(`purchases.receiveWithInvoices.update — ${dto.documentNumber}, lines: ${plan.lines.length}`);
    return { success: true, message: `Invoice "${dto.documentNumber}" updated.` };
  }

  // Posts a draft Receive with Invoice: posts each of its receipts (stock lands, PO counters move) and then posts its
  // invoice (cost settles, holds are computed) in one transaction, in its site's context; holds never block posting. The
  // purchases its PO lines are scheduled for are told in the same transaction
  async post(invoiceId: string, leCurrencyCode: string, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const invoice = await this.findDraftReceiveWithInvoiceOrThrow(invoiceId);
    const documents = await this.invoiceDocumentsService.findDocuments(invoice.id);
    const { receipts } = documents;
    for (const receipt of receipts) this.goodsReceiptsService.assertPostable(receipt);
    const actorId = headers.userId || null;

    await this.postService.inSiteContext(receipts[0], leCurrencyCode, headers, () =>
      this.database.runInTransaction(async () => {
        for (const receipt of receipts) {
          const landing = await this.postService.prepareLanding(receipt, leCurrencyCode);
          await this.postService.land(receipt, landing, leCurrencyCode);
        }
        const posted = await this.invoicesService.findDraftOrThrow(invoice.id, 'post');
        await this.invoicesService.assertPostable(posted, leCurrencyCode);
        await this.supplierBillingService.assertSupplierPostable(posted);
        await this.supplierBillingService.postDraft(posted, leCurrencyCode, actorId);
        await this.progressService.notifyOrderLines(
          documents.lines.flatMap((line) => (line.purchaseOrderItemId ? [line.purchaseOrderItemId] : [])),
        );
      }),
    );
    this.logger.log(`purchases.receiveWithInvoices.post — ${invoice.documentNumber}, receipts: ${receipts.length}`);
    return { success: true, message: `Invoice "${invoice.documentNumber}" posted with its goods.` };
  }

  // Returns a Receive with Invoice with its lines (batch and location from its receipts; the direct purchase allocation
  // and purchase a line orders, when one), purchases, receipts and holds
  async findById(invoiceId: string, leCurrencyCode: string): Promise<ReceiveWithInvoiceDetailDto> {
    const invoice = await this.findReceiveWithInvoiceOrThrow(invoiceId);
    const documents = await this.invoiceDocumentsService.findDocuments(invoice.id);
    const itemLines = documents.lines.filter((line) => line.lineType === SupplierBillingLineTypeValues.ITEM);
    const orderLineIds = _.uniq(
      itemLines.flatMap((line) => (line.purchaseOrderItemId ? [line.purchaseOrderItemId] : [])),
    );
    const [orderLines, scheduleLines, receiptLines, { holds }] = await Promise.all([
      this.purchaseOrderItemsService.findRowsByIds(orderLineIds),
      this.scheduleLinesService.findByLineIds(orderLineIds),
      this.findReceiptLines(documents),
      this.invoicesService.findById(invoice.id, leCurrencyCode),
    ]);
    const allocationIds = _.uniq(
      scheduleLines.flatMap((scheduleLine) =>
        scheduleLine.purchaseItemAllocationId ? [scheduleLine.purchaseItemAllocationId] : [],
      ),
    );
    const allocations =
      allocationIds.length > 0 ? await this.allocationsService.findForOrdering({ allocationIds }) : [];
    const [firstOrderLine] = orderLines;
    const order = firstOrderLine
      ? await this.purchaseOrdersService.findDetailOrThrow(firstOrderLine.purchaseOrderId)
      : null;
    const lines = itemLines.flatMap((line) => {
      const orderLine = orderLines.find((row) => row.id === line.purchaseOrderItemId);
      if (!orderLine) return [];
      const allocationId =
        scheduleLines.find((scheduleLine) => scheduleLine.purchaseOrderItemId === orderLine.id)
          ?.purchaseItemAllocationId ?? null;
      const allocation = allocations.find((row) => row.id === allocationId);
      return [
        ReceiveWithInvoiceDetailLineDto.from(
          line,
          {
            orderLine,
            allocationId,
            purchase: allocation ? { id: allocation.purchaseId, purchaseNumber: allocation.purchaseNumber } : null,
          },
          receiptLines.find(
            (receiptLine) =>
              receiptLine.goodsReceiptItemId === line.goodsReceiptItemId &&
              receiptLine.goodsReceiptLotId === line.goodsReceiptLotId,
          ),
          invoice.currencyCode,
          leCurrencyCode,
        ),
      ];
    });
    return ReceiveWithInvoiceDetailDto.from(invoice, {
      status:
        invoice.status === SupplierBillingStatusValues.POSTED
          ? SupplierBillingStatusValues.POSTED
          : SupplierBillingStatusValues.DRAFT,
      leCurrencyCode,
      purchasingOrganizationId: order ? order.purchasingOrganizationId : null,
      receipts: documents.receipts,
      lines,
      holds,
    });
  }

  // Returns what an invoice of the supplier may still receive at a site: its released direct purchase allocations on
  // open purchases with quantity not yet on a PO, and the confirmed PO lines invoiced with the goods with
  // quantity not yet received nor on another draft invoice; the excluded invoice's own lines count as open
  async findOpenLines(
    query: ReceiveWithInvoiceOpenLinesQueryDto,
    siteId: string,
  ): Promise<ReceiveWithInvoiceOpenLineDto[]> {
    const excluded = query.excludeInvoiceId
      ? await this.invoiceDocumentsService.findDocuments(query.excludeInvoiceId)
      : undefined;
    const { allocations, orderLines, orders } = await this.findReceivable(query.supplierId, siteId);
    const ownScheduled = await this.findScheduledOnInvoice(excluded);
    const direct = allocations.flatMap((allocation) => {
      if (allocation.purchaseStatus !== PurchaseStatusValues.OPEN || allocation.receivingClosedAt !== null) return [];
      const open = this.allocationsService.openToOrder(allocation).plus(ownScheduled.get(allocation.id) ?? 0);
      return open.gt(0) ? [ReceiveWithInvoiceOpenLineDto.fromAllocation(allocation, open)] : [];
    });
    const pending = await this.deliveryLinesService.findPendingOnSupplierBilling(
      orderLines.map((line) => line.id),
      excluded?.receipts.map((receipt) => receipt.inboundDeliveryId) ?? [],
    );
    const ordersById = _.keyBy(orders, 'id');
    const ordered = orderLines
      .map((line) =>
        ReceiveWithInvoiceOpenLineDto.fromOrderLine(line, ordersById[line.purchaseOrderId], pending.get(line.id) ?? 0),
      )
      .filter((line) => line.openQty > 0);
    return [...direct, ...ordered];
  }

  // Discards a draft Receive with Invoice: its invoice, draft receipts, the deliveries created behind them and the direct
  // purchases' PO it drafted, in one transaction
  async discard(invoiceId: string): Promise<SuccessResponseDto> {
    const invoice = await this.findDraftReceiveWithInvoiceOrThrow(invoiceId);
    const documents = await this.invoiceDocumentsService.findDocuments(invoice.id);
    await this.database.runInTransaction(() => this.invoiceDocumentsService.remove(invoice, documents, false));
    this.logger.log(`purchases.receiveWithInvoices.discard — ${invoice.documentNumber}`);
    return { success: true, message: `Invoice "${invoice.documentNumber}" discarded.` };
  }

  // Checks an invoice and plans what it drafts: the supplier is purchasable at the site, a foreign invoice has a rate,
  // every location is the site's, every line receives a released direct purchase allocation of the supplier on an open
  // purchase or a confirmed PO line invoiced with the goods in the invoice's currency, lot-tracked items
  // carry a batch, and the allocations are ordered on one confirmed PO per purchasing group in the invoice's currency at its
  // prices
  private async planReceiveWithInvoice(
    dto: ReceiveWithInvoiceDto,
    site: ReceiveWithInvoiceSite,
  ): Promise<ReceiveWithInvoicePlan> {
    const terms = this.supplierTermsService.requireActiveSnapshot(
      await this.supplierTermsService.findPurchasingSnapshot(dto.supplierId, site.siteId, {
        purchasingOrganizationId: dto.purchasingOrganizationId,
      }),
    );
    const exchangeRate = this.purchaseOrdersService.resolveExchangeRateOrThrow(
      dto.currencyCode,
      site.leCurrencyCode,
      dto.exchangeRate,
    );
    await this.assertLocationsAtSite(dto, site.siteId);
    const sources = await this.findReceivable(dto.supplierId, site.siteId);
    const lines = await Promise.all(dto.lines.map((line) => this.planLine(dto, line, sources)));
    this.assertNoRepeatedLines(lines);

    const direct = lines.filter((planned) => planned.allocationId !== null);
    const directItemIds = _.uniq(direct.map((planned) => planned.inventoryItemId));
    if (directItemIds.length > 0) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite(directItemIds, 'lines', site.siteId);
    }
    const directLines = await Promise.all(
      Object.values(_.groupBy(direct, 'allocationId')).map(async (planned): Promise<DirectOrderLine> => {
        const allocation = sources.allocations.find(
          (row) => row.id === planned[0].allocationId,
        ) as OrderingAllocationRow;
        const uomQty = planned.reduce((total, entry) => total.plus(entry.line.quantity), new Decimal(0));
        const priced = await this.uomConversionsService.priceAtUsualContent(
          allocation.inventoryItemId,
          allocation.uomId,
          planned[0].line,
        );
        return {
          allocation,
          uomQty: uomQty.toNumber(),
          primaryUomQty: planned[0].primaryPerUnit.times(uomQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber(),
          unitPrice: priced.unitPrice,
          contentPrice: priced.contentPrice,
        };
      }),
    );
    const directsByGroup = _.groupBy(directLines, (line) => line.allocation.purchasingGroupId);
    return {
      siteId: site.siteId,
      supplierId: dto.supplierId,
      directs: _.sortBy(Object.keys(directsByGroup)).map((purchasingGroupId) => ({
        siteId: site.siteId,
        purchasingOrganizationId: terms.purchasingOrganizationId,
        purchasingGroupId,
        supplierId: dto.supplierId,
        currencyCode: dto.currencyCode,
        exchangeRate,
        orderDate: this.orderingService.dateOf(dto.receivedDate),
        lines: directsByGroup[purchasingGroupId],
      })),
      lines,
    };
  }

  // Drafts an invoice's documents and computes its holds, in the caller's transaction
  private async buildDocuments(
    invoice: InvoiceForLines,
    dto: ReceiveWithInvoiceDto,
    plan: ReceiveWithInvoicePlan,
    leCurrencyCode: string,
  ): Promise<void> {
    await this.invoiceDocumentsService.build(invoice, dto, plan, leCurrencyCode);
    await this.holdsService.sync(invoice.id, leCurrencyCode);
  }

  // Loads what the supplier may receive with an invoice at a site: its released direct purchase allocations and the lines
  // of its confirmed POs invoiced with the goods
  private async findReceivable(supplierId: string, siteId: string): Promise<ReceivableSources> {
    const [allocations, confirmed] = await Promise.all([
      this.allocationsService.findForOrdering({ supplierId, siteId, released: true }, receivedWithInvoice),
      this.purchaseOrdersService.findForSupplierAtSite({
        supplierId,
        siteId,
        statuses: [PurchaseOrderStatusValues.CONFIRMED],
      }),
    ]);
    const orders = confirmed.filter(
      (po) => po.supplyingSiteId === null && ordersFirst({ ordering: po.ordering, fromOwnSite: false }),
    );
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds(orders.map((po) => po.id));
    const orderLines = lines.filter((line) => invoicedWithGoods({ invoicing: line.invoicing, fromOwnSite: false }));
    return { allocations, orderLines, orders };
  }

  // Sums, per allocation, what an invoice's own direct PO already schedules of it, so its edit counts it as open
  private async findScheduledOnInvoice(
    documents: ReceiveWithInvoiceDocuments | undefined,
  ): Promise<Map<string, number>> {
    if (!documents) return new Map();
    const scheduleLines = await this.scheduleLinesService.findByLineIds(
      documents.lines.flatMap((line) => (line.purchaseOrderItemId ? [line.purchaseOrderItemId] : [])),
    );
    const scheduled = new Map<string, number>();
    for (const scheduleLine of scheduleLines) {
      if (!scheduleLine.purchaseItemAllocationId) continue;
      const due = new Decimal(scheduleLine.primaryUomQty).minus(scheduleLine.cancelledPrimaryQty);
      scheduled.set(
        scheduleLine.purchaseItemAllocationId,
        due.plus(scheduled.get(scheduleLine.purchaseItemAllocationId) ?? 0).toNumber(),
      );
    }
    return scheduled;
  }

  // Checks one invoice line against the allocation or PO line it receives and works out its item, batch and location
  private async planLine(
    dto: ReceiveWithInvoiceDto,
    line: ReceiveWithInvoiceLineDto,
    sources: ReceivableSources,
  ): Promise<ReceiveWithInvoiceLinePlan> {
    const received = line.allocationId
      ? this.receivedAllocation(line.allocationId, sources)
      : this.receivedOrderLine(dto, line.purchaseOrderItemId ?? '', sources);
    return {
      line,
      allocationId: line.allocationId ?? null,
      purchaseOrderItemId: line.allocationId ? null : (line.purchaseOrderItemId ?? null),
      inventoryItemId: received.inventoryItemId,
      uomId: received.uomId,
      tracking: received.tracking,
      primaryPerUnit: received.primaryPerUnit,
      locationId: line.locationId ?? dto.defaultLocationId,
      lot: this.lotOf(received, line),
      ...(await this.measuredBatchOf(received, line)),
    };
  }

  // Works out what a line's batch was measured at and its pieces; a line of an item counted in pieces puts its whole batch
  // away, so its quantity and the batch must say the same
  private async measuredBatchOf(
    item: ReceivedItem,
    line: ReceiveWithInvoiceLineDto,
  ): Promise<Pick<ReceiveWithInvoiceLinePlan, 'size' | 'pieces'>> {
    const [size, unitByBatch] = await Promise.all([
      this.uomConversionsService.measureBatch(item.inventoryItemId, line.size ?? null),
      this.uomConversionsService.findUnitByBatch(item.inventoryItemId),
    ]);
    if (!size || unitByBatch?.sizeKind !== UomSizeKindValues.PIECES_BY_BATCH) return { size, pieces: null };
    const received = new Decimal(line.quantity).plus(line.freeQty);
    const inPieces = item.uomId === size.uomId;
    const measured = inPieces ? size.uomQty : size.primaryUomQty;
    if (!(inPieces ? received : received.times(item.primaryPerUnit)).eq(measured)) {
      throw new BadRequestException({
        label: 'Batch Differs from the Line',
        detail: `"${item.inventoryItemName}" is invoiced and free for ${received.toString()} in all, but its batch was measured as ${size.uomQty} ${unitByBatch.symbol} at ${size.primaryUomQty}. Enter the same on both.`,
        errors: [{ field: 'lines', message: 'Quantity and batch differ' }],
      });
    }
    return { size, pieces: size.uomQty };
  }

  // Finds the released direct purchase allocation an invoice line receives, rejecting one that is not the supplier's at
  // the site or whose purchase no longer receives
  private receivedAllocation(allocationId: string, sources: ReceivableSources): ReceivedItem {
    const allocation = sources.allocations.find((row) => row.id === allocationId);
    if (!allocation) {
      throw new BadRequestException({
        label: 'Allocation Not Found',
        detail:
          'An invoice line names an allocation that is not a released direct purchase allocation of this supplier at this site.',
        errors: [{ field: 'lines', message: 'Unknown allocation' }],
      });
    }
    if (allocation.purchaseStatus !== PurchaseStatusValues.OPEN || allocation.receivingClosedAt !== null) {
      throw new ConflictException({
        label: 'Not Receivable with Invoice',
        detail: `"${allocation.inventoryItemName}" on "${allocation.purchaseNumber}" is not open for receiving: the purchase is ${allocation.purchaseStatus === PurchaseStatusValues.OPEN ? 'closed for receiving' : allocation.purchaseStatus.toLowerCase()}.`,
      });
    }
    return {
      inventoryItemId: allocation.inventoryItemId,
      inventoryItemName: allocation.inventoryItemName,
      uomId: allocation.uomId,
      tracking: allocation.tracking,
      primaryPerUnit: new Decimal(allocation.primaryUomQty).dividedBy(allocation.uomQty),
    };
  }

  // Finds the confirmed PO line invoiced with the goods an invoice line receives, rejecting one that is not
  // the supplier's at the site or is ordered in another currency than the invoice
  private receivedOrderLine(
    dto: ReceiveWithInvoiceDto,
    purchaseOrderItemId: string,
    sources: ReceivableSources,
  ): ReceivedItem {
    const orderLine = sources.orderLines.find((row) => row.id === purchaseOrderItemId);
    const po = sources.orders.find((row) => row.id === orderLine?.purchaseOrderId);
    if (!orderLine || !po) {
      throw new BadRequestException({
        label: 'Order Line Not Found',
        detail: `An invoice line names a purchase order line that is not invoiced with its goods on a confirmed order of this supplier at this site.`,
        errors: [{ field: 'lines', message: 'Unknown order line' }],
      });
    }
    if (po.currencyCode !== dto.currencyCode) {
      throw new BadRequestException({
        label: 'Different Currency',
        detail: `"${po.poNumber}" is ordered in ${po.currencyCode}; this invoice is in ${dto.currencyCode}.`,
        errors: [{ field: 'currencyCode', message: `Order in ${po.currencyCode}` }],
      });
    }
    return {
      inventoryItemId: orderLine.inventoryItemId,
      inventoryItemName: orderLine.inventoryItemName ?? '',
      uomId: orderLine.uomId,
      tracking: orderLine.tracking,
      primaryPerUnit: new Decimal(orderLine.primaryUomQty).dividedBy(orderLine.uomQty),
    };
  }

  // Returns the batch a lot-tracked item's invoice line puts away, rejecting one without a batch number or expiry, or an
  // item tracked by serial, which an invoice does not capture
  private lotOf(item: ReceivedItem, line: ReceiveWithInvoiceLineDto): ReceiveWithInvoiceLot | null {
    const isSerialTracked =
      item.tracking === InventoryTrackingValues.SERIAL || item.tracking === InventoryTrackingValues.LOT_SERIAL;
    if (isSerialTracked) {
      throw new BadRequestException({
        label: 'Serials Not Supported',
        detail: `"${item.inventoryItemName}" is tracked by serial; receive it in Goods Receipts, where serials are scanned.`,
        errors: [{ field: 'lines', message: 'Serial-tracked item' }],
      });
    }
    if (!ReceiveWithInvoiceOpenLineDto.isLotTracked(item)) return null;
    if (!line.lotNumber || !line.expiryDate) {
      throw new BadRequestException({
        label: 'Batch Required',
        detail: `"${item.inventoryItemName}" is tracked by lot; enter the batch number and expiry date of each line.`,
        errors: [{ field: 'lines', message: 'Batch and expiry required' }],
      });
    }
    return {
      lotNumber: line.lotNumber,
      expiryDate: line.expiryDate,
      manufacturingDate: line.manufacturingDate ?? null,
      mrp: line.mrp ?? null,
    };
  }

  // Rejects an item without lots invoiced on two lines, or a batch invoiced twice for the same allocation or PO line
  private assertNoRepeatedLines(lines: ReceiveWithInvoiceLinePlan[]): void {
    const keys = lines.map(
      (planned) => `${planned.allocationId ?? planned.purchaseOrderItemId}:${planned.lot?.lotNumber ?? ''}`,
    );
    if (_.uniq(keys).length === keys.length) return;
    throw new BadRequestException({
      label: 'Repeated Line',
      detail:
        'Each allocation or PO line is invoiced once, or once per batch for an item tracked by lot. Combine the repeated lines.',
      errors: [{ field: 'lines', message: 'Repeated allocation or batch' }],
    });
  }

  // Rejects a default or line location that is not the site's
  private async assertLocationsAtSite(dto: ReceiveWithInvoiceDto, siteId?: string): Promise<void> {
    await Promise.all([
      this.locationsService.assertAtSite(dto.defaultLocationId, 'defaultLocationId', siteId),
      this.locationsService.assertAllAtSite(
        dto.lines.flatMap((line) => (line.locationId ? [line.locationId] : [])),
        'lines',
        siteId,
      ),
    ]);
  }

  // Rejects changing the supplier or currency of a drafted invoice; a different one is a new invoice
  private assertSameSupplierAndCurrency(invoice: SupplierBillingRow, dto: ReceiveWithInvoiceDto): void {
    if (invoice.supplierId === dto.supplierId && invoice.currencyCode === dto.currencyCode) return;
    throw new BadRequestException({
      label: 'Supplier and Currency Fixed',
      detail: `Invoice "${invoice.documentNumber}" stays with its supplier in ${invoice.currencyCode}. Discard it and enter a new invoice instead.`,
      errors: [
        { field: invoice.supplierId === dto.supplierId ? 'currencyCode' : 'supplierId', message: 'Cannot change' },
      ],
    });
  }

  // Returns the supplier invoice header a Receive with Invoice enters
  private invoiceHeaderOf(dto: ReceiveWithInvoiceDto): CreateSupplierBillingDto {
    return {
      supplierId: dto.supplierId,
      purchasingOrganizationId: dto.purchasingOrganizationId,
      documentNumber: dto.documentNumber,
      documentDate: dto.documentDate,
      taxDate: dto.taxDate,
      currencyCode: dto.currencyCode,
      exchangeRate: dto.exchangeRate,
      notes: dto.notes,
    };
  }

  // Loads the receipt lines of an invoice's receipt items, with their lots and locations
  private findReceiptLines(documents: ReceiveWithInvoiceDocuments): Promise<GoodsReceiptLineRow[]> {
    const itemIds = _.uniq(
      documents.lines.flatMap((line) => (line.goodsReceiptItemId ? [line.goodsReceiptItemId] : [])),
    );
    return this.receiptLinesService.findLinesOfItems(itemIds);
  }

  // Loads a Receive with Invoice, throwing when the invoice is out of reach, cancelled or not received with its invoice
  private async findReceiveWithInvoiceOrThrow(invoiceId: string): Promise<SiteSupplierBillingRow> {
    const invoice = await this.invoicesService.findDetailOrThrow(invoiceId);
    const { siteId } = invoice;
    if (siteId && invoice.isReceiveWithInvoice && invoice.status !== SupplierBillingStatusValues.CANCELLED) {
      return { ...invoice, siteId };
    }
    throw new NotFoundException('Receive with Invoice not found.');
  }

  // Loads a draft Receive with Invoice, the only state it changes, posts or is discarded in
  private async findDraftReceiveWithInvoiceOrThrow(invoiceId: string): Promise<SiteSupplierBillingRow> {
    const invoice = await this.findReceiveWithInvoiceOrThrow(invoiceId);
    if (invoice.status === SupplierBillingStatusValues.DRAFT) return invoice;
    throw new ConflictException({
      label: 'Invoice Posted',
      detail: `Invoice "${invoice.documentNumber}" is posted with its goods; change it in Supplier Invoices.`,
    });
  }
}
