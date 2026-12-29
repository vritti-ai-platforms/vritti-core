import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import { GoodsReceiptLineItemsDomainService } from '@domain/goods-receipt-line-items/services/goods-receipt-line-items.service';
import type { GoodsReceiptLineRow } from '@domain/goods-receipt-lines/repositories/goods-receipt-lines.repository';
import { GoodsReceiptLinesDomainService } from '@domain/goods-receipt-lines/services/goods-receipt-lines.service';
import { GoodsReceiptLotsDomainService } from '@domain/goods-receipt-lots/services/goods-receipt-lots.service';
import type { GoodsReceiptDto } from '@domain/goods-receipts/dto/entity/goods-receipt.dto';
import type { GoodsReceiptItemRow } from '@domain/goods-receipts/repositories/goods-receipt-items.repository';
import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import {
  type GoodsReceiptItemCost,
  GoodsReceiptItemsDomainService,
} from '@domain/goods-receipts/services/goods-receipt-items.service';
import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemLotsDomainService } from '@domain/inventory-item-lots/services/inventory-item-lots.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import {
  PurchaseOrderDeliveryCostsDomainService,
  type ReceivedDeliveryCost,
} from '@domain/purchase-orders/services/purchase-order-delivery-costs.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { allocateByWeight, type CurrencyCode, minorToMajor } from '@vritti/api-sdk/money';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { formatISO, parseISO } from 'date-fns';
import {
  CostCategoryValues,
  CostDistributionMethodValues,
  CostSourceTypeValues,
  ExchangeRateUsageValues,
  type ExchangeRatio,
  type GoodsReceiptLot,
  InboundDeliverySourceValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  type InventoryItemQuant,
  InventoryTrackingValues,
  isOverDelivered,
  sameBatchSize,
  takeOfQuant,
} from '@/db/schema';
import { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';
import { TransitLossesService } from '@/modules/site/internal-supply/services/transit-losses.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { SupplierBillingService } from '@/modules/site/suppliers/billing/root/services/supplier-billing.service';
import { SelfBillingService } from '@/modules/site/suppliers/billing/self-billing/services/self-billing.service';

export interface ReceiptLanding {
  costs: GoodsReceiptItemCost[];
  lotsByItemId: Map<string, GoodsReceiptLot[]>;
}

@Injectable()
export class GoodsReceiptsPostService {
  private readonly logger = new Logger(GoodsReceiptsPostService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly goodsReceiptsService: GoodsReceiptsDomainService,
    private readonly itemsService: GoodsReceiptItemsDomainService,
    private readonly lotsService: GoodsReceiptLotsDomainService,
    private readonly linesService: GoodsReceiptLinesDomainService,
    private readonly lineItemsService: GoodsReceiptLineItemsDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly deliveryCostsService: PurchaseOrderDeliveryCostsDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly inventoryLotsService: InventoryItemLotsDomainService,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly itemValuationService: ItemValuationDomainService,
    private readonly inboundDeliveriesService: InboundDeliveriesDomainService,
    private readonly inboundDeliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchaseProgressService: PurchaseProgressService,
    private readonly selfBillingService: SelfBillingService,
    private readonly supplierBillingService: SupplierBillingService,
    private readonly transitLossesService: TransitLossesService,
    private readonly exchangeRatesService: ExchangeRatesDomainService,
    private readonly importLandingService: ImportLandingService,
  ) {}

  // Lands a draft receipt's accepted stock at its site at provisional PO cost, in that site's context, and moves the
  // counters and statuses of the PO lines and delivery it fulfils; its items must be enabled at the site and an existing
  // lot must carry the same MRP. The purchases its PO lines are scheduled for are told, and what it received on
  // self-invoiced orders is drafted into our self-invoice, in the same transaction; what a receipt from another of our
  // sites writes off is settled with it. A Receive with Invoice receipt is posted only with its supplier invoice
  async post(id: string, leCurrencyCode: string, headers: NatsHeaders): Promise<GoodsReceiptDto> {
    const receipt = await this.goodsReceiptsService.findDraftOrThrow(id, 'Cannot Post');
    if (receipt.deliverySource === InboundDeliverySourceValues.SUPPLIER_BILLING) {
      this.purchasesRepository.rejectChangeOutside(
        `Goods receipt "${receipt.grNumber}"`,
        'its supplier invoice in Receive with Invoice',
      );
    }
    this.goodsReceiptsService.assertPostable(receipt);

    await this.inSiteContext(receipt, leCurrencyCode, headers, async () => {
      const landing = await this.prepareLanding(receipt, leCurrencyCode);
      const items = landing.costs.map((cost) => cost.item);
      this.transitLossesService.assertWriteOff(receipt, items);
      await this.database.runInTransaction(async () => {
        await this.land(receipt, landing, leCurrencyCode);
        await this.transitLossesService.settle(receipt, items, headers.userId);
        await this.purchaseProgressService.notifyOrderLines(landing.costs.map((cost) => cost.item.purchaseOrderItemId));
        await this.supplierBillingService.matchAwaitingGoods(receipt.id, { siteId: receipt.siteId, leCurrencyCode });
        await this.selfBillingService.draftForReceipt(receipt.id, { siteId: receipt.siteId, leCurrencyCode });
      });
    });

    this.logger.log(`goodsReceipts.post — ${receipt.grNumber} at site ${receipt.siteId}`);
    return this.goodsReceiptsService.findById(id);
  }

  // Lands a prepared draft's stock with its share of its order lines' delivery costs and of the duty and costs of the
  // import consignment it came on, marks it posted and moves the documents it fulfils, in the caller's transaction.
  // Stock one of our sites shipped arrives at what it left at and takes no delivery costs
  async land(receipt: GoodsReceiptRow, landing: ReceiptLanding, leCurrencyCode: string): Promise<void> {
    const deliveryCosts =
      receipt.deliverySource === InboundDeliverySourceValues.SHIPPED
        ? []
        : await this.accrueDeliveryCosts(landing.costs, leCurrencyCode);
    for (const cost of landing.costs) {
      await this.landItem(
        receipt,
        cost,
        landing.lotsByItemId.get(cost.item.id) ?? [],
        deliveryCosts.filter((deliveryCost) => deliveryCost.goodsReceiptItemId === cost.item.id),
        leCurrencyCode,
      );
    }
    await this.itemsService.keepExchangeRates(landing.costs);
    await this.goodsReceiptsService.markPosted(receipt.id);
    await this.moveFulfilledDocuments(receipt, landing.costs);
  }

  // Records what a receipt's items take of the duty and costs of their import consignment and of their order lines'
  // delivery costs, leaving out of the order's what the consignment bears
  private async accrueDeliveryCosts(
    costs: GoodsReceiptItemCost[],
    leCurrencyCode: string,
  ): Promise<ReceivedDeliveryCost[]> {
    const imported = await this.importLandingService.accrueReceipt(
      costs.map((cost) => ({
        goodsReceiptItemId: cost.item.id,
        inboundDeliveryLineId: cost.item.inboundDeliveryLineId,
        quantity: cost.orderPrimaryQty,
      })),
    );
    const agreed = await this.deliveryCostsService.accrueReceipt(
      costs.map((cost) => ({
        goodsReceiptItemId: cost.item.id,
        purchaseOrderItemId: cost.item.purchaseOrderItemId,
        acceptedPrimaryQty: cost.orderPrimaryQty,
        exchangeRate: cost.exchangeRate,
        borneByConsignment: imported.borneByItem.get(cost.item.id) ?? [],
      })),
      leCurrencyCode,
    );
    return [...imported.shares, ...agreed];
  }

  // Runs work in a receipt's site context, which landing stock needs, with the legal entity's currency
  inSiteContext<T>(
    receipt: Pick<GoodsReceiptRow, 'siteId'>,
    leCurrencyCode: string,
    headers: NatsHeaders,
    run: () => Promise<T>,
  ): Promise<T> {
    const siteContext: NatsHeaders = {
      ...headers,
      siteId: receipt.siteId,
      leCurrencyCode: leCurrencyCode,
    };
    return this.database.runWithRlsContext(siteContext, run);
  }

  // Checks a draft's items are enabled at its site and its lots keep their MRPs, and works out what it lands at. An
  // item of an order in another currency whose rate is not fixed is valued at the organization's purchasing rate on
  // the day the receipt arrives
  async prepareLanding(receipt: GoodsReceiptRow, leCurrencyCode: string): Promise<ReceiptLanding> {
    const receivedOn = formatISO(parseISO(receipt.receivedDate), { representation: 'date' });
    const dayRates = new Map<string, ExchangeRatio>();
    for (const currencyCode of await this.itemsService.findReceiptDayCurrencies(receipt.id, leCurrencyCode)) {
      const ratio = await this.exchangeRatesService.findRatio(
        ExchangeRateUsageValues.PURCHASING,
        currencyCode,
        leCurrencyCode,
        receivedOn,
      );
      if (ratio) dayRates.set(currencyCode, ratio);
    }
    const costs = await this.itemsService.findProvisionalCosts(receipt.id, leCurrencyCode, (item) =>
      dayRates.get(item.poCurrencyCode),
    );
    await this.inventoryItemSitesRepository.isAddedToSite(
      _.uniq(costs.map((cost) => cost.item.inventoryItemId)),
      'items',
      receipt.siteId,
    );
    if (receipt.deliverySource !== InboundDeliverySourceValues.SHIPPED) this.assertNotOverDelivered(costs);
    const lotsByItemId = new Map<string, GoodsReceiptLot[]>();
    for (const cost of costs) {
      const lots = await this.lotsService.findLotsOfItem(cost.item.id);
      await this.assertLotMrpsKept(cost.item, lots, leCurrencyCode);
      if (receipt.deliverySource !== InboundDeliverySourceValues.SHIPPED)
        await this.assertLotSizesKept(cost.item, lots);
      lotsByItemId.set(cost.item.id, lots);
    }
    return { costs, lotsByItemId };
  }

  // Moves what the posted receipt accepted and rejected onto its PO lines' counters, completing the delivery of those
  // that expect no more, then its POs' statuses and its delivery's status
  private async moveFulfilledDocuments(receipt: GoodsReceiptRow, costs: GoodsReceiptItemCost[]): Promise<void> {
    await this.purchaseOrderItemsService.applyReceipt(
      costs.map((cost) => ({
        purchaseOrderItemId: cost.item.purchaseOrderItemId,
        acceptedPrimaryQty: cost.orderPrimaryQty,
        rejectedPrimaryQty: cost.item.rejectedPrimaryQty,
      })),
      'apply',
    );
    if (receipt.deliverySource !== InboundDeliverySourceValues.SHIPPED) {
      await this.purchaseOrderItemsService.completeDeliveries(costs.map((cost) => cost.item));
    }
    await this.purchaseOrdersService.syncProgressOfItems(costs.map((cost) => cost.item.purchaseOrderItemId));
    await this.inboundDeliveriesService.syncReceiptStatus(receipt.inboundDeliveryId);
  }

  // Rejects receiving more of an order line than it allows, on this receipt and those posted before it together
  private assertNotOverDelivered(costs: GoodsReceiptItemCost[]): void {
    const over = costs.filter(({ item, orderPrimaryQty }) =>
      isOverDelivered(
        {
          due: new Decimal(item.poPrimaryUomQty).plus(item.poFreePrimaryQty).minus(item.poCancelledPrimaryQty),
          accepted: new Decimal(item.alreadyAcceptedPrimaryQty).plus(orderPrimaryQty),
        },
        item,
      ),
    );
    if (over.length === 0) return;
    const names = over.map(({ item }) => `"${item.inventoryItemName}"`).join(', ');
    throw new ConflictException({
      label: 'More Than Ordered',
      detail: `More of ${names} arrived than its order line accepts. Receive what was ordered, or allow the over-delivery on the purchase order line first.`,
      errors: over.map(({ item }) => ({ field: `items.${item.id}`, message: 'More than the order line accepts' })),
    });
  }

  // Rejects a receipt lot whose batch already exists for the item with another MRP; a lot keeps the MRP it was created with
  private async assertLotMrpsKept(
    item: GoodsReceiptItemRow,
    lots: GoodsReceiptLot[],
    leCurrencyCode: string,
  ): Promise<void> {
    for (const lot of lots) {
      if (lot.mrp === null) continue;
      const existing = await this.inventoryLotsService.findByItemAndNumber(item.inventoryItemId, lot.lotNumber);
      if (!existing || (existing.mrp === lot.mrp && existing.mrpCurrencyCode === leCurrencyCode)) continue;
      const existingMrp =
        existing.mrp === null || !existing.mrpCurrencyCode
          ? 'no MRP'
          : `MRP ${existing.mrpCurrencyCode} ${minorToMajor(existing.mrp, existing.mrpCurrencyCode as CurrencyCode)}`;
      throw new ConflictException({
        label: 'Lot MRP Differs',
        detail: `Lot ${lot.lotNumber} of "${item.inventoryItemName}" already exists with ${existingMrp}; a lot keeps the MRP it was created with. Correct the MRP on the receipt lot.`,
      });
    }
  }

  // Rejects a receipt lot whose batch already exists for the item at another size; a batch has one size, so stock left
  // of it and stock coming in weigh the same per piece
  private async assertLotSizesKept(item: GoodsReceiptItemRow, lots: GoodsReceiptLot[]): Promise<void> {
    for (const lot of lots) {
      const size = lotSizeOf(lot);
      if (!size) continue;
      const existing = await this.inventoryLotsService.findByItemAndNumber(item.inventoryItemId, lot.lotNumber);
      const kept = existing && (await this.inventoryLotsService.findSize(existing.id));
      if (!existing || (kept && kept.uomId === size.uomId && sameBatchSize(kept, size))) continue;
      const keptSize = kept
        ? `${kept.uomQty} at ${kept.primaryUomQty} ${item.primaryUomSymbol}`
        : 'without having been measured';
      throw new ConflictException({
        label: 'Lot Size Differs',
        detail: `Lot ${lot.lotNumber} of "${item.inventoryItemName}" is already in stock, received as ${keptSize}. Receive this stock at that size or under a new lot number.`,
      });
    }
  }

  // Turns an item's lines into quants with ledger entries and spreads its value over them
  private async landItem(
    receipt: GoodsReceiptRow,
    cost: GoodsReceiptItemCost,
    lots: GoodsReceiptLot[],
    deliveryCosts: ReceivedDeliveryCost[],
    leCurrencyCode: string,
  ): Promise<void> {
    const lines = await this.linesService.findLinesOfItem(cost.item.id);
    const inventoryLotIdByReceiptLotId = await this.resolveInventoryLots(cost.item, lots, leCurrencyCode);
    if (receipt.deliverySource === InboundDeliverySourceValues.SHIPPED) {
      await this.landFromTransit(receipt, cost, lines, inventoryLotIdByReceiptLotId, leCurrencyCode);
      return;
    }

    await this.itemValuationService.applyReceipt(
      this.valuationSource(receipt, cost),
      Decimal.sum(0, ...lines.map((line) => line.primaryUomQty)),
      cost.value + deliveryCosts.reduce((total, deliveryCost) => total + deliveryCost.stockValue, 0n),
      { landed: false },
    );

    const quantityByQuantId = new Map<string, Decimal>();
    // What each line weighs in the item's value: what it holds of the content the order prices, else its quantity
    const valueWeights = lines.map((line) => this.valueWeightOf(cost.item, line, lots));
    const totalWeight = Decimal.sum(0, ...valueWeights);
    const weightByQuantId = new Map<string, Decimal>();
    for (const [index, line] of lines.entries()) {
      const weight = valueWeights[index];
      const unitCost =
        cost.item.poContentUnitPrice === null || totalWeight.isZero()
          ? cost.unitCost
          : BigInt(
              weight
                .times(cost.value.toString())
                .dividedBy(totalWeight)
                .dividedBy(line.primaryUomQty)
                .toFixed(0, Decimal.ROUND_HALF_UP),
            );
      const quantId = await this.landLine(
        receipt,
        { ...cost, unitCost },
        line,
        lots,
        inventoryLotIdByReceiptLotId,
        leCurrencyCode,
      );
      quantityByQuantId.set(quantId, (quantityByQuantId.get(quantId) ?? new Decimal(0)).plus(line.primaryUomQty));
      weightByQuantId.set(quantId, (weightByQuantId.get(quantId) ?? new Decimal(0)).plus(weight));
    }

    await this.allocateItemValue(receipt, cost, weightByQuantId, leCurrencyCode);
    await this.allocateDeliveryCosts(receipt, deliveryCosts, quantityByQuantId, leCurrencyCode);
  }

  // Puts an item of a delivery one of our sites shipped away from transit: each line takes the stock in transit its
  // delivery line carries with the line's lot, oldest first, into the line's location, keeping its supplier and cost —
  // already the site's own since it left the supplying site, so no value is spread and no entry is added to the ledger
  private async landFromTransit(
    receipt: GoodsReceiptRow,
    cost: GoodsReceiptItemCost,
    lines: GoodsReceiptLineRow[],
    inventoryLotIdByReceiptLotId: Map<string, string>,
    leCurrencyCode: string,
  ): Promise<void> {
    const carried = await this.inboundDeliveryLinesService.findLineQuants([cost.item.inboundDeliveryLineId]);
    const transits: InventoryItemQuant[] = [];
    for (const row of carried) {
      const quant = await this.quantsRepository.findQuantForUpdate(row.transitQuantId);
      if (quant) transits.push(quant);
    }
    const tracking =
      cost.item.inventoryItemTracking === InventoryTrackingValues.LOT
        ? InventoryTrackingValues.LOT
        : InventoryTrackingValues.QUANTITY;
    let landedQuantity = new Decimal(0);
    let landedValue = new Decimal(0);
    for (const line of lines) {
      const lotId =
        line.goodsReceiptLotId === null ? null : (inventoryLotIdByReceiptLotId.get(line.goodsReceiptLotId) ?? null);
      let left = new Decimal(line.packQty ?? line.primaryUomQty);
      for (const transit of transits) {
        if (left.lte(0)) break;
        if (transit.lotId !== lotId) continue;
        const { quantity: take, pieces, counted } = takeOfQuant(transit, left, cost.item.primaryUomDecimals);
        if (take.lte(0)) continue;
        await this.takeFromTransit(transit, tracking, take, pieces);
        const { quant } = await this.quantsService.createQuantScoped({
          inventoryItemId: cost.item.inventoryItemId,
          locationId: line.locationId,
          quantity: take.toNumber(),
          pieces,
          tracking,
          unitCost: transit.unitCost,
          lotId: transit.lotId,
          supplierId: transit.supplierId,
          costCurrency: leCurrencyCode,
          sourceType: CostSourceTypeValues.GOODS_RECEIPT,
          sourceId: receipt.id,
        });
        await this.linesService.linkQuant(line.id, quant.id);
        landedQuantity = landedQuantity.plus(take);
        landedValue = landedValue.plus(take.times(transit.unitCost.toString()));
        left = left.minus(counted);
      }
      if (left.gt(0)) {
        throw new ConflictException({
          label: 'Not in Transit',
          detail: `${left.toString()} of "${cost.item.inventoryItemName}" on ${receipt.grNumber} isn't on its way in that lot; receive what the delivery carries.`,
        });
      }
    }
    await this.itemValuationService.applyReceipt(
      this.valuationSource(receipt, cost),
      landedQuantity,
      BigInt(landedValue.toFixed(0, Decimal.ROUND_HALF_UP)),
      { landed: true },
    );
    await this.writeOffTransit(receipt, cost, transits, tracking);
  }

  // Takes what an item of a shipped delivery lost or had damaged on its way out of the stock in transit its delivery
  // line still carries once its lines have landed, as an adjustment naming the receipt and why
  private async writeOffTransit(
    receipt: GoodsReceiptRow,
    cost: GoodsReceiptItemCost,
    transits: InventoryItemQuant[],
    tracking: typeof InventoryTrackingValues.LOT | typeof InventoryTrackingValues.QUANTITY,
  ): Promise<void> {
    if (cost.item.writtenOffPrimaryQty <= 0) return;
    const inPieces = transits.some((transit) => transit.packUomId !== null);
    if (inPieces && !cost.item.orderedInPieces) {
      throw new ConflictException({
        label: 'Write Off by the Piece',
        detail: `"${cost.item.inventoryItemName}" is counted in pieces but ordered in ${cost.item.uomSymbol}, so how many pieces were lost isn't known. Receive every piece and write the lost ones off with a stock adjustment.`,
      });
    }
    let left = new Decimal(inPieces ? cost.item.writtenOffQuantity : cost.item.writtenOffPrimaryQty);
    let writtenOff = new Decimal(0);
    let writtenOffPieces = 0;
    for (const transit of transits) {
      if (left.lte(0)) break;
      const { quantity: take, pieces, counted } = takeOfQuant(transit, left, cost.item.primaryUomDecimals);
      if (take.lte(0)) continue;
      await this.takeFromTransit(transit, tracking, take, pieces);
      writtenOff = writtenOff.plus(take);
      writtenOffPieces += pieces ?? 0;
      left = left.minus(counted);
    }
    if (left.gt(0)) {
      throw new ConflictException({
        label: 'Not in Transit',
        detail: `Only ${new Decimal(inPieces ? cost.item.writtenOffQuantity : cost.item.writtenOffPrimaryQty).minus(left).toString()} of "${cost.item.inventoryItemName}" is still on its way to write off on ${receipt.grNumber}.`,
      });
    }
    await this.ledgerService.createEntry({
      inventoryItemId: cost.item.inventoryItemId,
      type: InventoryItemLedgerTypeValues.ADJUSTMENT,
      quantity: writtenOff.negated().toNumber(),
      packQty: inPieces ? -writtenOffPieces : null,
      referenceType: InventoryItemLedgerReferenceTypeValues.GOODS_RECEIPT,
      referenceId: receipt.id,
      notes: `Written off in transit on ${receipt.grNumber}: ${receipt.writeOffReason}`,
    });
  }

  // Takes stock, with its pieces when counted in them, out of a quant in transit and off the copy read of it
  private async takeFromTransit(
    transit: InventoryItemQuant,
    tracking: typeof InventoryTrackingValues.LOT | typeof InventoryTrackingValues.QUANTITY,
    quantity: Decimal,
    pieces: number | undefined,
  ): Promise<void> {
    await this.quantsService.adjustQuantScoped(transit.id, {
      tracking,
      delta: quantity.negated().toNumber(),
      pieces: pieces === undefined ? undefined : -pieces,
    });
    transit.quantity = new Decimal(transit.quantity).minus(quantity).toNumber();
    if (transit.packQty !== null && pieces !== undefined) transit.packQty -= pieces;
  }

  // Finds the inventory lot of each receipt lot, or creates it carrying the receipt lot's MRP, and links the two
  private async resolveInventoryLots(
    item: GoodsReceiptItemRow,
    lots: GoodsReceiptLot[],
    leCurrencyCode: string,
  ): Promise<Map<string, string>> {
    const inventoryLotIdByReceiptLotId = new Map<string, string>();
    for (const lot of lots) {
      const inventoryLot =
        (await this.inventoryLotsService.findByItemAndNumber(item.inventoryItemId, lot.lotNumber)) ??
        (await this.inventoryLotsService.createLot({
          inventoryItemId: item.inventoryItemId,
          lotNumber: lot.lotNumber,
          manufacturingDate: lot.manufacturingDate,
          expiryDate: lot.expiryDate,
          mrp: lot.mrp,
          mrpCurrencyCode: lot.mrp === null ? null : leCurrencyCode,
          size: lotSizeOf(lot),
        }));
      await this.lotsService.linkInventoryLot(lot.id, inventoryLot.id);
      inventoryLotIdByReceiptLotId.set(lot.id, inventoryLot.id);
    }
    return inventoryLotIdByReceiptLotId;
  }

  // Creates (or merges into) the quant one line lands in at the item's provisional unit cost, and its ledger entry
  private async landLine(
    receipt: GoodsReceiptRow,
    cost: GoodsReceiptItemCost,
    line: GoodsReceiptLineRow,
    lots: GoodsReceiptLot[],
    inventoryLotIdByReceiptLotId: Map<string, string>,
    leCurrencyCode: string,
  ): Promise<string> {
    const lot = lots.find((receiptLot) => receiptLot.id === line.goodsReceiptLotId);
    const isSerialTracked =
      cost.item.inventoryItemTracking === InventoryTrackingValues.SERIAL ||
      cost.item.inventoryItemTracking === InventoryTrackingValues.LOT_SERIAL;
    const serials = isSerialTracked ? await this.lineItemsService.findSerialsOfLine(line.id) : [];

    const { quant } = await this.quantsService.createQuantScoped({
      inventoryItemId: cost.item.inventoryItemId,
      locationId: line.locationId,
      quantity: line.primaryUomQty,
      pieces: line.packQty ?? undefined,
      tracking: cost.item.inventoryItemTracking,
      unitCost: cost.unitCost,
      lotId: lot ? (inventoryLotIdByReceiptLotId.get(lot.id) ?? null) : null,
      lot: lot
        ? { lotNumber: lot.lotNumber, manufacturingDate: lot.manufacturingDate, expiryDate: lot.expiryDate }
        : undefined,
      serialNumbers: isSerialTracked ? serials.map((serial) => serial.serialNumber) : undefined,
      supplierId: receipt.supplierId,
      costCurrency: leCurrencyCode,
      sourceType: CostSourceTypeValues.GOODS_RECEIPT,
      sourceId: receipt.id,
      skipCostBaseline: true,
    });
    await this.linesService.linkQuant(line.id, quant.id);

    await this.ledgerService.createEntry({
      inventoryItemId: cost.item.inventoryItemId,
      type: InventoryItemLedgerTypeValues.GOODS_RECEIPT,
      quantity: line.primaryUomQty,
      packQty: line.packQty,
      referenceType: InventoryItemLedgerReferenceTypeValues.GOODS_RECEIPT,
      referenceId: receipt.id,
      notes: receipt.notes,
    });
    return quant.id;
  }

  // What a line weighs in its item's value: the content its lot holds when the order prices the content, else its quantity
  private valueWeightOf(item: GoodsReceiptItemRow, line: GoodsReceiptLineRow, lots: GoodsReceiptLot[]): Decimal {
    const quantity = new Decimal(line.primaryUomQty);
    if (item.poContentUnitPrice === null) return quantity;
    const lot = lots.find((receiptLot) => receiptLot.id === line.goodsReceiptLotId);
    const size = lot && lotSizeOf(lot);
    return size ? quantity.times(size.uomQty).dividedBy(size.primaryUomQty) : quantity;
  }

  // Splits the item's provisional value over its quants by what each weighs in it, summing exactly, and pins each in the junction
  private async allocateItemValue(
    receipt: GoodsReceiptRow,
    cost: GoodsReceiptItemCost,
    weightByQuantId: Map<string, Decimal>,
    leCurrencyCode: string,
  ): Promise<void> {
    const quantities = [...weightByQuantId.entries()];
    if (quantities.length === 0 || cost.value <= 0n) return;
    const slices = allocateByWeight(
      cost.value,
      quantities.map(([, weight]) => weight.toNumber()),
    );

    await this.quantsService.bookCost(
      {
        category: CostCategoryValues.ITEM,
        totalAmount: cost.value,
        currencyCode: leCurrencyCode,
        sourceType: CostSourceTypeValues.GOODS_RECEIPT,
        sourceId: receipt.id,
        distributionMethod: CostDistributionMethodValues.BY_QUANTITY,
        unallocatedAmount: 0n,
      },
      quantities.map(([quantId], index) => ({ quantId, allocatedAmount: slices[index] })),
    );

    for (const [index, [quantId]] of quantities.entries()) {
      await this.quantsService.addQuantCostValue(quantId, slices[index], slices[index]);
    }
  }

  // Splits what the item took of each delivery cost over its quants by quantity, summing exactly, as a cost of freight
  // or customs on each
  private async allocateDeliveryCosts(
    receipt: GoodsReceiptRow,
    deliveryCosts: ReceivedDeliveryCost[],
    quantityByQuantId: Map<string, Decimal>,
    leCurrencyCode: string,
  ): Promise<void> {
    const quantities = [...quantityByQuantId.entries()];
    if (quantities.length === 0) return;
    for (const ofCategory of Object.values(_.groupBy(deliveryCosts, 'category'))) {
      const amount = ofCategory.reduce((total, deliveryCost) => total + deliveryCost.stockValue, 0n);
      if (amount <= 0n) continue;
      const slices = allocateByWeight(
        amount,
        quantities.map(([, quantity]) => quantity.toNumber()),
      );
      await this.quantsService.bookCost(
        {
          category: ofCategory[0].category,
          totalAmount: amount,
          currencyCode: leCurrencyCode,
          sourceType: CostSourceTypeValues.GOODS_RECEIPT,
          sourceId: receipt.id,
          distributionMethod: CostDistributionMethodValues.BY_QUANTITY,
          unallocatedAmount: 0n,
          notes: 'Planned delivery cost',
        },
        quantities.map(([quantId], index) => ({ quantId, allocatedAmount: slices[index] })),
      );
      for (const [index, [quantId]] of quantities.entries()) {
        await this.quantsService.addQuantCostValue(quantId, slices[index], slices[index]);
      }
    }
  }

  // Names a receipt's item at its site as what changes the item's valuation price there
  private valuationSource(receipt: GoodsReceiptRow, cost: GoodsReceiptItemCost) {
    return {
      inventoryItemId: cost.item.inventoryItemId,
      siteId: receipt.siteId,
      sourceType: CostSourceTypeValues.GOODS_RECEIPT,
      sourceId: receipt.id,
    };
  }
}

// Returns what a receipt lot was measured at, none for one that was not
function lotSizeOf(lot: GoodsReceiptLot): { uomId: string; uomQty: number; primaryUomQty: number } | null {
  if (lot.uomId === null || lot.uomQty === null || lot.primaryUomQty === null) return null;
  return { uomId: lot.uomId, uomQty: lot.uomQty, primaryUomQty: lot.primaryUomQty };
}
