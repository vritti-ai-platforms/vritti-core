import {
  InventoryItemMrpsDomainService,
  type MrpLine,
} from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { SetPurchaseOrderItemControlsDto } from '@domain/purchase-order-items/dto/request/set-purchase-order-item-controls.dto';
import {
  PurchaseOrderItemsDomainService,
  type PurchaseOrderLinesContext,
} from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import {
  type OrderLinePrice,
  SupplierItemPricesDomainService,
} from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemTerms } from '@domain/supplier-items/repositories/supplier-items.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { ContentPriceViewDto } from '@domain/uom-conversions/dto/entity/content-price-view.dto';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { addDays, formatISO, parseISO } from 'date-fns';
import {
  type ExchangeRatio,
  type LinePriceSource,
  LinePriceSourceValues,
  PurchaseOrderStatusValues,
} from '@/db/schema';
import type {
  PurchaseOrderSupplyCostDto,
  PurchaseOrderSupplyTotalDto,
} from '@/modules/site/internal-supply/dto/entity/purchase-order-supply-cost.dto';
import {
  type BuyingWorkspace,
  InternalSupplyService,
  type InternalSupplySites,
  invoiceFollows,
} from '@/modules/site/internal-supply/services/internal-supply.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type { PurchaseOrderItemDefaultsDto } from '../dto/entity/purchase-order-item-defaults.dto';
import type { PurchaseOrderItemWithDisplayDto } from '../dto/entity/purchase-order-item-with-display.dto';
import type { PurchaseOrderItemDefaultsQueryDto } from '../dto/request/purchase-order-item-defaults-query.dto';
import type {
  AddPurchaseOrderLineDto,
  RemovePurchaseOrderLineDto,
  UpdatePurchaseOrderLineDto,
} from '../dto/request/purchase-order-line-writes.dto';
import type { PurchaseOrderSupplyCostQueryDto } from '../dto/request/purchase-order-supply-cost-query.dto';
import type { PurchaseOrderSupplyTotalsQueryDto } from '../dto/request/purchase-order-supply-totals-query.dto';

@Injectable()
export class PurchaseOrdersItemsService {
  private readonly logger = new Logger(PurchaseOrdersItemsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly mrpsService: InventoryItemMrpsDomainService,
    private readonly purchasingOrgSupplierSettings: PurchasingOrgSupplierSettingsDomainService,
    private readonly internalSupplyService: InternalSupplyService,
    private readonly progressService: PurchaseProgressService,
  ) {}

  // Orders an item the PO's site carries, in one of its units, defaulting the scheme from the price in force for the
  // supplier's item in that unit and the delivery from its lead time at the site, when the supplier has one; a site whose
  // rules buy the item only from suppliers set up for it needs this supplier set up there. A draft to one of our sites
  // is priced again by the supplying company's catalog in the same transaction
  async addItem(
    { internalSupply, ...dto }: AddPurchaseOrderLineDto,
    workspace: BuyingWorkspace,
  ): Promise<CreateResponseDto<{ id: string }>> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    await this.inventoryItemSitesRepository.canPurchaseAtSite([dto.inventoryItemId], 'inventoryItemId', po.siteId);
    await this.purchasingRulesService.assertSourced(
      po.supplierId,
      po.siteId,
      [{ inventoryItemId: dto.inventoryItemId, uomId: dto.uomId, onDate: dto.expectedDeliveryDate }],
      'inventoryItemId',
    );
    await this.uomConversionsService.assertQuantitiesFit([
      { uomId: dto.uomId, quantity: dto.schemeBuyQty, field: 'schemeBuyQty' },
      { uomId: dto.uomId, quantity: dto.schemeFreeQty, field: 'schemeFreeQty' },
    ]);
    const supplierItem = await this.supplierItemsService.findByItemAndUnit(
      po.supplierId,
      dto.inventoryItemId,
      dto.uomId,
    );
    const mrpId = await this.lineMrpId(po, dto, dto);
    if (po.supplyingSiteId !== null) await this.assertOnceOnInternal(po, { ...dto, mrpId });
    const [primaryUomQty, price, terms, supplier] = await Promise.all([
      this.uomConversionsService.toPrimaryUomQuantity(dto.inventoryItemId, dto.uomId, dto.uomQty, 'uomQty'),
      supplierItem && po.purchasingOrganizationId
        ? this.supplierItemPricesService.resolvePriceForOrderLine(
            supplierItem.id,
            { siteId: po.siteId, purchasingOrgId: po.purchasingOrganizationId, mrpId },
            po.orderDate,
          )
        : undefined,
      this.supplierItemsService.findTermsAtSite(
        po.supplierId,
        { siteId: po.siteId, purchasingOrgId: po.purchasingOrganizationId },
        [dto],
      ),
      this.supplierTerms(po),
    ]);
    const leadTimeDays = terms.get(SupplierItemsDomainService.termsKey(dto))?.leadTimeDays ?? 0;
    const priced = await this.uomConversionsService.priceAtUsualContent(dto.inventoryItemId, dto.uomId, dto);

    const line = await this.database.runInTransaction(async () => {
      const pricedPo = await this.withConversionRate(po, dto.unitPrice.currency, dto.conversionRate);
      const created = await this.itemsService.addItem(pricedPo, priced, {
        inventoryItemId: dto.inventoryItemId,
        uomId: dto.uomId,
        mrpId,
        expectedDeliveryDate:
          dto.expectedDeliveryDate ??
          formatISO(addDays(parseISO(po.orderDate), leadTimeDays), { representation: 'date' }),
        primaryUomQty,
        scheme: {
          buyQty: dto.schemeBuyQty ?? price?.schemeBuyQty ?? null,
          freeQty: dto.schemeFreeQty ?? price?.schemeFreeQty ?? null,
          hasScheme: dto.hasScheme ?? (price?.schemeBuyQty != null && price?.schemeFreeQty != null),
        },
        supplierCurrencies: supplier.currencyCodes,
        priceSource: PurchaseOrdersItemsService.priceSourceOf(dto, price),
      });
      await this.purchaseOrdersService.syncTotalAmount(po.id);
      await this.priceInternalDraft(po, internalSupply, workspace);
      return created;
    });

    this.logger.log(`purchaseOrders.addItem — PO: ${po.poNumber}, item: ${dto.inventoryItemId}`);
    return {
      success: true,
      message: `Line item added to purchase order "${po.poNumber}".`,
      data: { id: line.id },
    };
  }

  // Changes a line's item, quantity, price, scheme or expected delivery and syncs the PO total; a line of an item the site
  // has blocked buying may be lowered, repriced or rescheduled, but not raised. A draft to one of our sites is priced
  // again by the supplying company's catalog in the same transaction
  async updateItem(
    { internalSupply, ...dto }: UpdatePurchaseOrderLineDto,
    workspace: BuyingWorkspace,
  ): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    const item = await this.itemsService.findOnPurchaseOrderOrThrow(po.id, dto.itemId);
    const inventoryItemId = dto.inventoryItemId ?? item.inventoryItemId;
    await this.uomConversionsService.assertQuantitiesFit([
      { uomId: item.uomId, quantity: dto.schemeBuyQty, field: 'schemeBuyQty' },
      { uomId: item.uomId, quantity: dto.schemeFreeQty, field: 'schemeFreeQty' },
    ]);
    const primaryUomQty = await this.uomConversionsService.toPrimaryUomQuantity(
      inventoryItemId,
      item.uomId,
      dto.uomQty ?? item.uomQty,
      'uomQty',
    );
    if (inventoryItemId !== item.inventoryItemId) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite([inventoryItemId], 'inventoryItemId', po.siteId);
    } else if (new Decimal(primaryUomQty).gt(item.primaryUomQty)) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite([inventoryItemId], 'uomQty', po.siteId);
    }
    const supplier = await this.supplierTerms(po);
    const priced = await this.uomConversionsService.priceAtUsualContent(inventoryItemId, item.uomId, dto);
    const mrpId =
      dto.mrpId !== undefined || dto.mrp !== undefined || inventoryItemId !== item.inventoryItemId
        ? await this.lineMrpId(po, { inventoryItemId, uomId: item.uomId }, dto)
        : item.mrpId;

    return this.database.runInTransaction(async () => {
      const pricedPo = dto.unitPrice
        ? await this.withConversionRate(po, dto.unitPrice.currency, dto.conversionRate)
        : po;
      const result = await this.itemsService.updateItem(pricedPo, priced, {
        mrpId,
        primaryUomQty,
        scheme: {
          buyQty: dto.schemeBuyQty ?? item.schemeBuyQty,
          freeQty: dto.schemeFreeQty ?? item.schemeFreeQty,
          hasScheme: dto.hasScheme ?? item.hasScheme,
        },
        supplierCurrencies: supplier.currencyCodes,
      });
      await this.purchaseOrdersService.syncTotalAmount(po.id);
      await this.priceInternalDraft(po, internalSupply, workspace);
      return result;
    });
  }

  // Returns one page of a PO's lines, each with the earliest its supplier can deliver it and whether that misses when it
  // is needed, each primary-unit counter also in its item's display unit
  async findForTable(
    purchaseOrderId: string,
    state: TableState,
  ): Promise<{ result: PurchaseOrderItemWithDisplayDto[]; count: number }> {
    const [po, { result, count }] = await Promise.all([
      this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId),
      this.itemsService.findForTable(purchaseOrderId, state),
    ]);
    const terms = await this.supplierItemsService.findTermsAtSite(
      po.supplierId,
      { siteId: po.siteId, purchasingOrgId: po.purchasingOrganizationId },
      result,
    );
    return {
      result: result.map(({ displayUnitRatios, ...line }) => {
        const earliestDeliveryDate = formatISO(
          addDays(parseISO(po.orderDate), terms.get(SupplierItemsDomainService.termsKey(line))?.leadTimeDays ?? 0),
          { representation: 'date' },
        );
        return {
          ...line,
          earliestDeliveryDate,
          missesNeededBy:
            line.openToReceivePrimaryQty > 0 && line.neededBy !== null && earliestDeliveryDate > line.neededBy,
          display: this.uomConversionsService.toDisplayUomQuantities(
            {
              primaryUomQty: line.primaryUomQty,
              expectedFreePrimaryQty: line.expectedFreePrimaryQty,
              receivedPrimaryQty: line.receivedPrimaryQty,
              rejectedPrimaryQty: line.rejectedPrimaryQty,
              invoicedPrimaryQty: line.invoicedPrimaryQty,
              returnedPrimaryQty: line.returnedPrimaryQty,
              cancelledPrimaryQty: line.cancelledPrimaryQty,
              duePrimaryQty: line.duePrimaryQty,
              openToReceivePrimaryQty: line.openToReceivePrimaryQty,
              openToInvoicePrimaryQty: line.openToInvoicePrimaryQty,
            },
            displayUnitRatios,
          ),
        };
      }),
      count,
    };
  }

  // What a PO's goods cost the site of ours that supplies them when no invoice follows, or that its own prices stand
  findSupplyCost(
    { id, internalSupply }: PurchaseOrderSupplyCostQueryDto,
    { readsCost }: { readsCost: boolean },
  ): Promise<PurchaseOrderSupplyCostDto> {
    return this.internalSupplyService.findPurchaseOrderCost(id, internalSupply, readsCost);
  }

  // What each PO to one of our sites comes to, for a list of them
  findSupplyTotals(
    { orders, siteTaxContexts }: PurchaseOrderSupplyTotalsQueryDto,
    { readsCost }: { readsCost: boolean },
  ): Promise<PurchaseOrderSupplyTotalDto[]> {
    return this.internalSupplyService.findPurchaseOrderTotals(orders, siteTaxContexts, readsCost);
  }

  // What a new line of an item starts with on the PO: the supplier's unit for it at the site unless one is given, the
  // item's current MRP in that unit unless one is given, the price in force there for the supplier's item in that unit
  // and MRP with its scheme, the delivery its lead time gives, and the supplier's confirmation and invoicing — each
  // empty where the supplier has nothing set up
  async findItemDefaults(query: PurchaseOrderItemDefaultsQueryDto): Promise<PurchaseOrderItemDefaultsDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(query.id);
    const uomId =
      query.uomId ??
      (await this.supplierItemsService.findSiteUnits(po.supplierId, po.siteId, [query.inventoryItemId])).get(
        query.inventoryItemId,
      ) ??
      null;
    const [supplierItem, mrpId] = uomId
      ? await Promise.all([
          this.supplierItemsService.findByItemAndUnit(po.supplierId, query.inventoryItemId, uomId),
          this.lineMrpId(po, { inventoryItemId: query.inventoryItemId, uomId }, { mrpId: query.mrpId }),
        ])
      : [undefined, null];
    const [price, terms, mrp, controls] = await Promise.all([
      supplierItem && po.purchasingOrganizationId
        ? this.supplierItemPricesService.resolvePriceForOrderLine(
            supplierItem.id,
            { siteId: po.siteId, purchasingOrgId: po.purchasingOrganizationId, mrpId },
            po.orderDate,
          )
        : undefined,
      uomId
        ? this.supplierItemsService.findTermsAtSite(
            po.supplierId,
            { siteId: po.siteId, purchasingOrgId: po.purchasingOrganizationId },
            [{ inventoryItemId: query.inventoryItemId, uomId }],
          )
        : new Map<string, SupplierItemTerms>(),
      mrpId ? this.mrpsService.findById(mrpId) : undefined,
      this.itemsService.findDefaultControls(po, uomId ? { inventoryItemId: query.inventoryItemId, uomId } : undefined),
    ]);
    const lineTerms = uomId
      ? terms.get(SupplierItemsDomainService.termsKey({ inventoryItemId: query.inventoryItemId, uomId }))
      : undefined;
    const leadTimeDays = lineTerms?.leadTimeDays ?? 0;
    return {
      uomId,
      mrpId,
      mrp: mrp ? CurrencyAmountDto.from(mrp.amount, mrp.currencyCode) : null,
      supplierItemCode: supplierItem?.supplierItemCode ?? null,
      minOrderQuantity: lineTerms?.minOrderQuantity ?? null,
      orderMultiple: lineTerms?.orderMultiple ?? null,
      unitPrice: price ? CurrencyAmountDto.from(price.unitPrice, price.currencyCode) : null,
      contentPrice: price ? ContentPriceViewDto.from(price, price.currencyCode) : null,
      unitPriceLastOrder: price ? price.lastOrder : null,
      schemeBuyQty: price?.schemeBuyQty ?? null,
      schemeFreeQty: price?.schemeFreeQty ?? null,
      ...controls,
      expectedDeliveryDate: formatISO(addDays(parseISO(po.orderDate), leadTimeDays), { representation: 'date' }),
    };
  }

  // Changes how a line is delivered and invoiced: its order's statuses follow and the purchases it orders for are told,
  // in one transaction
  async setControls(dto: SetPurchaseOrderItemControlsDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.itemsService.setControls(po, dto);
      await this.purchaseOrdersService.syncProgress([po.id]);
      await this.progressService.notifyOrderLines([dto.itemId]);
      return result;
    });
  }

  // Removes a line and syncs the PO total; what a draft to one of our sites still orders is priced again, as a price
  // scaled by quantity follows everything the PO orders of an item
  async removeItem(
    { id, itemId, internalSupply }: RemovePurchaseOrderLineDto,
    workspace: BuyingWorkspace,
  ): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
    return this.database.runInTransaction(async () => {
      const result = await this.itemsService.removeItem(po, itemId);
      await this.purchaseOrdersService.syncTotalAmount(po.id);
      await this.priceInternalDraft(po, internalSupply, workspace);
      return result;
    });
  }

  // Where a new line's entered price came from: still what the supplier's item is priced at — its price in force, at
  // any of its quantity breaks, or the site's last order of it — else entered by hand
  private static priceSourceOf(
    { unitPrice: entered, pricedByContent }: Pick<AddPurchaseOrderLineDto, 'unitPrice' | 'pricedByContent'>,
    price: OrderLinePrice | undefined,
  ): LinePriceSource {
    if (!price || entered.currency !== price.currencyCode) return LinePriceSourceValues.MANUAL;
    if ((price.contentUnitPrice !== null) !== (pricedByContent === true)) return LinePriceSourceValues.MANUAL;
    const amount = majorToMinor(entered.value, entered.currency as CurrencyCode, 'unitPrice');
    const listed = pricedByContent
      ? [
          price.contentUnitPrice,
          ...price.scales.map((scale) => scale.contentUnitPrice && BigInt(scale.contentUnitPrice)),
        ]
      : [price.unitPrice, ...price.scales.map((scale) => BigInt(scale.unitPrice))];
    if (!listed.includes(amount)) return LinePriceSourceValues.MANUAL;
    return price.lastOrder ? LinePriceSourceValues.LAST_ORDER : LinePriceSourceValues.PRICE_LIST;
  }

  // Refuses a second line of an item in the same unit and MRP on a PO to one of our sites: the supplying company's
  // catalog gives both the same price, so they are one line
  private async assertOnceOnInternal(
    po: PurchaseOrderRow,
    line: { inventoryItemId: string; uomId: string; mrpId: string | null },
  ): Promise<void> {
    const lines = await this.itemsService.findRowsByPurchaseOrderIds([po.id]);
    const same = lines.some(
      (existing) =>
        existing.inventoryItemId === line.inventoryItemId &&
        existing.uomId === line.uomId &&
        existing.mrpId === line.mrpId,
    );
    if (!same) return;
    throw new ConflictException({
      label: 'Already Ordered',
      detail: `This item is already on "${po.poNumber}" in the same unit and MRP. Change that line's quantity instead.`,
      errors: [{ field: 'inventoryItemId', message: 'Already on this order' }],
    });
  }

  // Prices a draft PO to one of our sites again from the supplying company's catalog, in the caller's transaction; a PO
  // to an outside supplier, or one past its draft whose prices are agreed, is left alone. One an invoice follows changes
  // only in a purchasing organization, which alone reads that catalog
  private async priceInternalDraft(
    po: PurchaseOrderRow,
    sites: InternalSupplySites | undefined,
    workspace: BuyingWorkspace,
  ): Promise<void> {
    if (po.supplyingSiteId === null || po.status !== PurchaseOrderStatusValues.DRAFT) return;
    if (!sites) {
      throw new BadRequestException({
        label: 'Sites Needed',
        detail: `"${po.poNumber}" is to one of our sites; both sites have to come with its lines.`,
      });
    }
    if (invoiceFollows(sites) && !workspace.purchasingOrgId) {
      throw new BadRequestException({
        label: 'Change It In Purchasing',
        detail: `${sites.supplyingSite.name} sells what "${po.poNumber}" orders at its catalog's prices, which the purchasing organization reads; change its items there.`,
      });
    }
    await this.internalSupplyService.priceDraft(po, sites);
  }

  // Stores a rate sent with a line for its quoted currency, converting the PO's other lines in it, and returns the PO
  private async withConversionRate(
    po: PurchaseOrderRow,
    currencyCode: string,
    rate: ExchangeRatio | undefined,
  ): Promise<PurchaseOrderLinesContext> {
    if (rate === undefined || currencyCode === po.currencyCode) return po;
    const stored = await this.purchaseOrdersService.setConversionRate(po, currencyCode, rate);
    const pricedPo = { ...po, conversionRates: { ...po.conversionRates, [currencyCode]: stored } };
    await this.itemsService.repriceSourceCurrency(pricedPo, currencyCode, stored);
    return pricedPo;
  }

  // The MRP a line orders: a new one entered in the PO's currency, recorded on the item when the PO's purchasing org may;
  // the one picked when it is the item's in the unit and the PO's currency; none when null; else the item's current one
  private async lineMrpId(
    po: PurchaseOrderRow,
    line: MrpLine,
    asked: { mrpId?: string | null; mrp?: CurrencyAmountDto },
  ): Promise<string | null> {
    if (asked.mrp) {
      if (asked.mrpId !== undefined) {
        throw new BadRequestException({
          label: 'Two MRPs',
          detail: "Pick one of the item's MRPs or enter a new one, not both.",
          errors: [{ field: 'mrp', message: 'Pick or enter, not both' }],
        });
      }
      return this.recordedMrpId(po, line, asked.mrp);
    }
    if (asked.mrpId) {
      await this.mrpsService.assertOfItem(asked.mrpId, line, po.currencyCode);
      return asked.mrpId;
    }
    if (asked.mrpId === null) return null;
    const current = await this.mrpsService.findCurrentIds([line], po.currencyCode);
    return current.get(InventoryItemMrpsDomainService.mrpLineKey(line)) ?? null;
  }

  // Records a new MRP entered on a line, refused unless the PO's purchasing org may record MRPs and it is in the PO's
  // currency; an amount the item already has in the unit is reused
  private async recordedMrpId(po: PurchaseOrderRow, line: MrpLine, mrp: CurrencyAmountDto): Promise<string> {
    if (
      po.purchasingOrganizationId &&
      !(await this.purchasingOrgSupplierSettings.purchaseOrdersAddMrps(po.purchasingOrganizationId))
    ) {
      throw new BadRequestException({
        label: 'MRP Entry Not Allowed',
        detail: "Your organization doesn't let this purchasing organization record MRPs. Pick one of the item's MRPs.",
        errors: [{ field: 'mrp', message: "Pick one of the item's MRPs" }],
      });
    }
    if (mrp.currency !== po.currencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `The MRP must be in the purchase order's currency (${po.currencyCode}).`,
        errors: [{ field: 'mrp', message: `Must be in ${po.currencyCode}` }],
      });
    }
    const row = await this.mrpsService.findOrRecord(
      line.inventoryItemId,
      line.uomId,
      po.currencyCode,
      majorToMinor(mrp.value, po.currencyCode as CurrencyCode, 'mrp'),
    );
    return row.id;
  }

  // Loads the supplier's terms in force at the PO's site in the PO's purchasing org — the currencies it orders in
  private supplierTerms(po: PurchaseOrderRow) {
    return this.supplierTermsService.findBySupplierAndSiteOrThrow(
      po.supplierId,
      po.siteId,
      PurchaseOrdersDomainService.termsScopeOf(po),
    );
  }
}
