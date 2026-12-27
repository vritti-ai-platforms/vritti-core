import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import type { SupplierPickerDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/entity/supplier-picker-delivery-cost.dto';
import { SupplierDeliveryCostsDomainService } from '@domain/supplier-delivery-costs/services/supplier-delivery-costs.service';
import type { SupplierItemPriceInForceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-in-force.dto';
import {
  type SupplierPickerPriceSource,
  SupplierPickerPriceSourceValues,
} from '@domain/supplier-item-prices/dto/entity/supplier-picker-price-source';
import type { PriceAtSite } from '@domain/supplier-item-prices/repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SiteTermsAt } from '@domain/supplier-items/repositories/supplier-items.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import _ from '@vritti/api-sdk/lodash';
import { type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { formatISO } from 'date-fns';
import { ExchangeRateUsageValues, type ExchangeRatio } from '@/db/schema';

@Injectable()
export class SupplierPickerPricesService {
  constructor(
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly deliveryCostsService: SupplierDeliveryCostsDomainService,
    private readonly exchangeRatesService: ExchangeRatesDomainService,
  ) {}

  // Adds to each supplier option (valued by supplier id) as `itemPrice` what it charges on the day (today when none is
  // given) for the item in the unit at the site, the site's override price else the purchasing organization's, null when
  // it has none in force in that unit — with its quantity breaks, and what one unit costs at the quantity when one is
  // asked for — and as `itemPriceSource` where that price comes from, and as `itemDeliveryCost` what its freight and
  // customs add at that quantity. One of our own sites has no price of its own: its source is the catalog its company
  // sells to our other sites from, which core fills in, and it charges no delivery costs
  async withItemPrice(
    result: SelectQueryResult,
    inventoryItemId: string,
    uomId: string,
    at: PriceAtSite,
    asked: { onDate?: string; quantity?: number } = {},
  ): Promise<SelectQueryResult> {
    const supplierIds = _.uniq(
      result.options.flatMap((option) => (option.additionals?.supplyingSiteId ? [] : [String(option.value)])),
    );
    const prices = await this.supplierItemPricesService.findPricesInForceBySupplier(
      inventoryItemId,
      uomId,
      at,
      supplierIds,
      asked.onDate,
      asked.quantity,
    );
    // A supplier with no price in force shows what the site last ordered the item from it at
    const lastOrders = await this.supplierItemPricesService.findLastOrderPricesBySupplier(
      inventoryItemId,
      uomId,
      at,
      supplierIds.filter((supplierId) => !prices.has(supplierId)),
      asked.quantity,
    );
    const deliveryCosts = await this.deliveryCostsOf(inventoryItemId, uomId, at, asked, [prices, lastOrders]);
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        additionals: {
          ...option.additionals,
          ...this.priceOf(option, prices, lastOrders),
          itemPriceNote: null,
          itemDeliveryCost: deliveryCosts.get(String(option.value)) ?? null,
        },
      })),
    };
  }

  // Adds to each supplier option (valued by supplier id) as `leadTimeDays` its lead time for the item at the site, in the
  // unit when one is given, null when it has none set or does not sell the item
  async withLeadTime(
    result: SelectQueryResult,
    inventoryItemId: string,
    uomId: string | undefined,
    at: SiteTermsAt,
  ): Promise<SelectQueryResult> {
    const leadTimes = await this.supplierItemsService.findLeadTimesBySupplier(
      result.options.map((option) => String(option.value)),
      at,
      inventoryItemId,
      uomId,
    );
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        additionals: { ...option.additionals, leadTimeDays: leadTimes.get(String(option.value)) ?? null },
      })),
    };
  }

  // What each priced supplier's delivery costs add to the item at the quantity asked for, on the day; none without a
  // quantity, or where no purchasing organization is named
  private async deliveryCostsOf(
    inventoryItemId: string,
    uomId: string,
    at: PriceAtSite,
    asked: { onDate?: string; quantity?: number },
    pricedBy: Map<string, SupplierItemPriceInForceDto>[],
  ): Promise<Map<string, SupplierPickerDeliveryCostDto>> {
    if (asked.quantity === undefined || asked.quantity <= 0 || !at.purchasingOrgId) return new Map();
    const unitPrices = new Map<string, { unitPrice: bigint; currencyCode: string }>();
    for (const [supplierId, price] of pricedBy.flatMap((priced) => [...priced.entries()])) {
      if (price.quantityUnitPrice === null) continue;
      const { currency, value } = price.quantityUnitPrice;
      unitPrices.set(supplierId, {
        unitPrice: majorToMinor(value, currency as CurrencyCode, 'unitPrice'),
        currencyCode: currency,
      });
    }
    const onDate = asked.onDate ?? formatISO(new Date(), { representation: 'date' });
    // A cost agreed in another currency is shown at the organization's purchasing rate on the day, read once a pair
    const ratios = new Map<string, Promise<ExchangeRatio | null>>();
    const ratioOf = (from: string, to: string) => {
      const pair = `${from}:${to}`;
      const known = ratios.get(pair);
      if (known) return known;
      const ratio = this.exchangeRatesService.findRatio(ExchangeRateUsageValues.PURCHASING, from, to, onDate);
      ratios.set(pair, ratio);
      return ratio;
    };
    return this.deliveryCostsService.findForPicker(
      { purchasingOrgId: at.purchasingOrgId, inventoryItemId, uomId, onDate, quantity: asked.quantity },
      unitPrices,
      ratioOf,
    );
  }

  // One option's price and where it comes from: one of our own sites is left to its catalog, an outside supplier
  // takes its price in force, else what the site last ordered the item from it at
  private priceOf(
    option: SelectQueryResult['options'][number],
    prices: Map<string, SupplierItemPriceInForceDto>,
    lastOrders: Map<string, SupplierItemPriceInForceDto>,
  ): { itemPrice: SupplierItemPriceInForceDto | null; itemPriceSource: SupplierPickerPriceSource } {
    if (option.additionals?.supplyingSiteId) {
      return { itemPrice: null, itemPriceSource: SupplierPickerPriceSourceValues.CATALOG };
    }
    const supplierId = String(option.value);
    const inForce = prices.get(supplierId);
    if (inForce) return { itemPrice: inForce, itemPriceSource: SupplierPickerPriceSourceValues.SUPPLIER_ITEM };
    const lastOrder = lastOrders.get(supplierId);
    return lastOrder
      ? { itemPrice: lastOrder, itemPriceSource: SupplierPickerPriceSourceValues.LAST_ORDER }
      : { itemPrice: null, itemPriceSource: SupplierPickerPriceSourceValues.SUPPLIER_ITEM };
  }
}
