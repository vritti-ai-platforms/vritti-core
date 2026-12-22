import {
  InventoryItemMrpsDomainService,
  type MrpLine,
} from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { AddPurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/add-purchase-order-item.dto';
import type { UpdatePurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/update-purchase-order-item.dto';
import {
  PurchaseOrderItemsDomainService,
  type PurchaseOrderLinesContext,
} from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemTerms } from '@domain/supplier-items/repositories/supplier-items.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { addDays, formatISO, parseISO } from 'date-fns';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type { PurchaseOrderItemDefaultsDto } from '../dto/entity/purchase-order-item-defaults.dto';
import type { PurchaseOrderItemWithDisplayDto } from '../dto/entity/purchase-order-item-with-display.dto';
import type { PurchaseOrderItemDefaultsQueryDto } from '../dto/request/purchase-order-item-defaults-query.dto';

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
  ) {}

  // Orders an item the PO's site carries, in one of its units, defaulting the scheme from the price in force for the
  // supplier's item in that unit and the delivery from its lead time at the site, when the supplier has one; a site whose
  // rules buy the item only from suppliers set up for it needs this supplier set up there
  async addItem(dto: AddPurchaseOrderItemDto): Promise<CreateResponseDto<{ id: string }>> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    await this.inventoryItemSitesRepository.canPurchaseAtSite([dto.inventoryItemId], 'inventoryItemId', po.siteId);
    await this.purchasingRulesService.assertSourced(
      po.supplierId,
      po.siteId,
      [{ inventoryItemId: dto.inventoryItemId, uomId: dto.uomId, onDate: dto.expectedDeliveryDate }],
      'inventoryItemId',
    );
    const supplierItem = await this.supplierItemsService.findByItemAndUnit(
      po.supplierId,
      dto.inventoryItemId,
      dto.uomId,
    );
    const mrpId = await this.lineMrpId(po, dto, dto);
    const [primaryUomQty, price, terms, supplier] = await Promise.all([
      this.uomConversionsService.toPrimaryUomQuantity(dto.inventoryItemId, dto.uomId, dto.uomQty),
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

    const line = await this.database.runInTransaction(async () => {
      const pricedPo = await this.withConversionRate(po, dto.unitPrice.currency, dto.conversionRate);
      const created = await this.itemsService.addItem(pricedPo, dto, {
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
      });
      await this.purchaseOrdersService.syncTotalAmount(po.id);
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
  // has blocked buying may be lowered, repriced or rescheduled, but not raised
  async updateItem(dto: UpdatePurchaseOrderItemDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    const item = await this.itemsService.findOnPurchaseOrderOrThrow(po.id, dto.itemId);
    const inventoryItemId = dto.inventoryItemId ?? item.inventoryItemId;
    const primaryUomQty = await this.uomConversionsService.toPrimaryUomQuantity(
      inventoryItemId,
      item.uomId,
      dto.uomQty ?? item.uomQty,
    );
    if (inventoryItemId !== item.inventoryItemId) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite([inventoryItemId], 'inventoryItemId', po.siteId);
    } else if (new Decimal(primaryUomQty).gt(item.primaryUomQty)) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite([inventoryItemId], 'uomQty', po.siteId);
    }
    const supplier = await this.supplierTerms(po);
    const mrpId =
      dto.mrpId !== undefined || dto.mrp !== undefined || inventoryItemId !== item.inventoryItemId
        ? await this.lineMrpId(po, { inventoryItemId, uomId: item.uomId }, dto)
        : item.mrpId;

    return this.database.runInTransaction(async () => {
      const pricedPo = dto.unitPrice
        ? await this.withConversionRate(po, dto.unitPrice.currency, dto.conversionRate)
        : po;
      const result = await this.itemsService.updateItem(pricedPo, dto, {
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

  // What a new line of an item starts with on the PO: the supplier's unit for it at the site unless one is given, the
  // item's current MRP in that unit unless one is given, the price in force there for the supplier's item in that unit
  // and MRP with its scheme, and the delivery its lead time gives — each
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
    const [price, terms, mrp] = await Promise.all([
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
      unitPrice: price ? CurrencyAmountDto.from(price.unitPrice, price.currencyCode) : null,
      schemeBuyQty: price?.schemeBuyQty ?? null,
      schemeFreeQty: price?.schemeFreeQty ?? null,
      expectedDeliveryDate: formatISO(addDays(parseISO(po.orderDate), leadTimeDays), { representation: 'date' }),
    };
  }

  // Removes a line and syncs the PO total
  async removeItem(purchaseOrderId: string, itemId: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(purchaseOrderId);
    return this.database.runInTransaction(async () => {
      const result = await this.itemsService.removeItem(po, itemId);
      await this.purchaseOrdersService.syncTotalAmount(po.id);
      return result;
    });
  }

  // Stores a rate sent with a line for its quoted currency, converting the PO's other lines in it, and returns the PO
  private async withConversionRate(
    po: PurchaseOrderRow,
    currencyCode: string,
    rate: number | undefined,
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
