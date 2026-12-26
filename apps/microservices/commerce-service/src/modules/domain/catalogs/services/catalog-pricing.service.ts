import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { PriceElementSourceValues, UomMeasureValues } from '@/db/schema';
import {
  type EngineBuyer,
  type EngineElement,
  type EngineLine,
  type EngineTaxRate,
  LineMeasureValues,
  measureOfCalculation,
  measureOfScaleBasis,
  type PricedLine,
  priceLine,
} from '../pricing/price-engine';
import {
  CatalogPricingDomainRepository,
  type MeasureUnitRow,
  type PricingListingRow,
  type VariantContentRow,
  type VariantUnitSizeRow,
} from '../repositories/catalog-pricing.repository';
import { CatalogsDomainService } from './catalogs.service';

export interface PricedListing {
  listingId: string;
  offeringVariantId: string;
  offeringId: string;
  code: string;
  offeringName: string;
  deliveringSiteId: string | null;
  // False when the listing, the variant or its offering is switched off
  isSellable: boolean;
  price: PricedLine;
}

// A variant to price and how many sales units of it the buyer holds
export interface PricingLine {
  code: string;
  quantity: number;
}

// What the organization's tax rules charge on a line of a tax class shipping from a site; nothing when the rules hold
// nothing for it or the site is not known
export type PricingTaxRatesOf = (line: { taxClassId: string; shipsFromSiteId: string | null }) => EngineTaxRate[];

// Reads the tax rules for a pricing run, once. It is asked only when the catalog's pricing scheme has a step worked
// out from the tax rules, so a scheme without one costs no tax query
export type PricingTaxSource = () => Promise<PricingTaxRatesOf>;

// A stock item at the site a line ships from
export interface PricingStock {
  inventoryItemId: string;
  siteId: string;
}

// What each site values a stock unit of each item at, in the catalog's currency; nothing for an item a site has never
// valued. It is asked only when the catalog's pricing scheme has a step taken from the cost
export type PricingCostSource = (stock: PricingStock[]) => Promise<(stock: PricingStock) => bigint | undefined>;

type LineMeasures = EngineLine['measuresPerSalesUnit'];

// What one sales unit of a variant weighs with its packaging, weighs without it and fills, in grams and millilitres;
// a figure is absent when one of the items the variant is made of does not have it
interface HeldPerSalesUnit {
  grossWeight: Decimal | undefined;
  netWeight: Decimal | undefined;
  volume: Decimal | undefined;
}

// The variant a catalog sells a stock item as: the one made of that item alone, with how many stock units of the item
// one sales unit holds
export interface ListedItemVariant {
  offeringVariantId: string;
  offeringId: string;
  code: string;
  offeringName: string;
  stockUnitsPerSalesUnit: string;
}

export interface CatalogPrices {
  catalogId: string;
  currencyCode: string;
  taxInclusive: boolean;
  // Keyed by variant code; a code the catalog does not list is absent
  listings: Map<string, PricedListing>;
}

@Injectable()
export class CatalogPricingDomainService {
  constructor(
    private readonly repository: CatalogPricingDomainRepository,
    private readonly catalogs: CatalogsDomainService,
  ) {}

  // Prices variants from a catalog for one buyer on one day by running the catalog's pricing scheme over its records;
  // each line's quantity picks the scale of a record scaled by quantity
  async priceVariants(input: {
    catalogId: string;
    partyId: string | null;
    siteId: string | null;
    onDate: string;
    lines: PricingLine[];
    taxes: PricingTaxSource;
    costs: PricingCostSource;
  }): Promise<CatalogPrices> {
    const catalog = await this.catalogs.requireCatalog(input.catalogId);
    const quantities = new Map(input.lines.map((line) => [line.code, line.quantity]));
    const listings = await this.repository.findListings(catalog.id, [...quantities.keys()]);

    // Everything that does not depend on the listings' categories is read at once; the records come last, narrowed to
    // the buyer and the lines, so a large catalog costs no more than the lines priced
    const [steps, exclusions, priceListIds, categoryChains] = await Promise.all([
      this.repository.findSchemeSteps(catalog.pricingSchemeId),
      this.repository.findExclusions(catalog.pricingSchemeId),
      this.repository.findPriceListIds(catalog.id, input.partyId, input.siteId),
      this.repository.findCategoryChains([
        ...new Set(listings.flatMap((listing) => (listing.categoryId ? [listing.categoryId] : []))),
      ]),
    ]);
    const recordElementIds = steps.flatMap((step) =>
      step.element && step.element.source === PriceElementSourceValues.RECORD ? [step.element.id] : [],
    );
    const usesTaxRules = steps.some((step) => step.element?.source === PriceElementSourceValues.TAX_RULES);
    const [records, taxRatesOf] = await Promise.all([
      this.repository.findRecords(catalog.id, recordElementIds, input.onDate, {
        partyId: input.partyId,
        siteId: input.siteId,
        priceListIds,
        offeringVariantIds: [...new Set(listings.map((listing) => listing.offeringVariantId))],
        categoryIds: [...new Set([...categoryChains.values()].flat())],
        taxClassIds: [...new Set(listings.map((listing) => listing.taxClassId))],
      }),
      usesTaxRules ? input.taxes() : undefined,
    ]);
    const buyer: EngineBuyer = { partyId: input.partyId, siteId: input.siteId, priceListIds };
    const namedUnits = records.flatMap((record) => [record.uomId, record.scaleUomId]);
    // Weights and volumes are read only when a step of the scheme is an amount per one or scaled by one
    const usesMeasures = steps.some((step) => step.element && CatalogPricingDomainService.isMeasured(step.element));
    // What a variant is made of is read once, and only when a step needs it: its cost is that of its items for the
    // stock one sales unit holds, and so are its weight and volume
    const sources = new Set(steps.flatMap((step) => (step.element ? [step.element.source] : [])));
    const usesCost = sources.has(PriceElementSourceValues.COST);
    const variantIds = [...new Set(listings.map((listing) => listing.offeringVariantId))];
    const [units, measureUnits, contents] = await Promise.all([
      this.unitsPerSalesUnit(
        listings.map((listing) => ({ offeringVariantId: listing.offeringVariantId, salesUomId: listing.salesUomId })),
        namedUnits,
      ),
      usesMeasures ? this.repository.findMeasureUnits([...new Set(namedUnits.flatMap((id) => (id ? [id] : [])))]) : [],
      usesCost || usesMeasures ? this.repository.findVariantContents(variantIds) : [],
    ]);
    const contentsOf = (offeringVariantId: string) =>
      contents.filter((row) => row.offeringVariantId === offeringVariantId);
    const shipsFrom = (listing: PricingListingRow) =>
      listing.deliveringSiteId === null ? input.siteId : listing.deliveringSiteId;
    const costOf = usesCost
      ? await input.costs(
          listings.flatMap((listing) => {
            const siteId = shipsFrom(listing);
            return siteId === null
              ? []
              : contentsOf(listing.offeringVariantId).map((row) => ({ inventoryItemId: row.inventoryItemId, siteId }));
          }),
        )
      : undefined;

    const priced = new Map<string, PricedListing>();
    for (const listing of listings) {
      const quantity = quantities.get(listing.code);
      const unitsPerSalesUnit = units.get(listing.offeringVariantId);
      if (quantity === undefined || !unitsPerSalesUnit) continue;
      const categoryIds = listing.categoryId ? categoryChains.get(listing.categoryId) : undefined;
      // A line ships from its listing's delivering site, or from the buyer's chosen store when the listing names none
      const made = contentsOf(listing.offeringVariantId);
      const shipsFromSiteId = shipsFrom(listing);
      priced.set(listing.code, {
        listingId: listing.listingId,
        offeringVariantId: listing.offeringVariantId,
        offeringId: listing.offeringId,
        code: listing.code,
        offeringName: listing.offeringName,
        deliveringSiteId: listing.deliveringSiteId,
        isSellable: listing.isSellable,
        price: priceLine(
          steps,
          records,
          buyer,
          {
            offeringVariantId: listing.offeringVariantId,
            taxClassId: listing.taxClassId,
            taxRates: taxRatesOf ? taxRatesOf({ taxClassId: listing.taxClassId, shipsFromSiteId }) : [],
            quantity: String(quantity),
            unitsPerSalesUnit,
            measuresPerSalesUnit: CatalogPricingDomainService.measuresIn(
              measureUnits,
              CatalogPricingDomainService.heldPerSalesUnit(made),
            ),
            categoryIds: categoryIds ?? [],
            mrp: listing.mrpCurrencyCode === catalog.currencyCode ? listing.mrpAmount : null,
            cost:
              costOf && shipsFromSiteId !== null
                ? CatalogPricingDomainService.costPerSalesUnit(made, (inventoryItemId) =>
                    costOf({ inventoryItemId, siteId: shipsFromSiteId }),
                  )
                : null,
          },
          exclusions,
        ),
      });
    }

    return {
      catalogId: catalog.id,
      currencyCode: catalog.currencyCode,
      taxInclusive: catalog.taxInclusive,
      listings: priced,
    };
  }

  // The variant a catalog sells each given stock item as, by item: among the variants on sale made of the item alone,
  // the one whose sales unit holds the least of it, so any quantity of stock can be counted in it. An item no such
  // variant is listed for is absent
  async findListedForItems(catalogId: string, inventoryItemIds: string[]): Promise<Map<string, ListedItemVariant>> {
    const rows = await this.repository.findListedVariantsOfItems(catalogId, [...new Set(inventoryItemIds)]);
    const listed = new Map<string, ListedItemVariant>();
    for (const row of rows) {
      if (row.stockUnitsPerItemUnit === null) continue;
      const stockUnitsPerSalesUnit = new Decimal(row.quantity).times(row.stockUnitsPerItemUnit);
      const current = listed.get(row.inventoryItemId);
      if (current && stockUnitsPerSalesUnit.greaterThanOrEqualTo(current.stockUnitsPerSalesUnit)) continue;
      listed.set(row.inventoryItemId, {
        offeringVariantId: row.offeringVariantId,
        offeringId: row.offeringId,
        code: row.code,
        offeringName: row.offeringName,
        stockUnitsPerSalesUnit: stockUnitsPerSalesUnit.toString(),
      });
    }
    return listed;
  }

  // For each variant, how many of each named unit one of its sales units comes to. The sales unit itself is always 1;
  // another unit of the sales unit's group follows the units' own sizes; any other unit goes through the one item the
  // variant is made of, and is left out when the variant is a bundle or the item cannot be counted in it
  async unitsPerSalesUnit(
    variants: { offeringVariantId: string; salesUomId: string }[],
    uomIds: (string | null)[],
  ): Promise<Map<string, Map<string, string>>> {
    const result = new Map<string, Map<string, string>>(
      variants.map((variant) => [variant.offeringVariantId, new Map([[variant.salesUomId, '1']])]),
    );
    const named = [...new Set(uomIds.flatMap((id) => (id ? [id] : [])))];
    const rows = await this.repository.findUnitSizes([...result.keys()], named);
    for (const row of rows) {
      const factor = CatalogPricingDomainService.factorOf(row);
      if (factor !== undefined) result.get(row.offeringVariantId)?.set(row.uomId, factor);
    }
    return result;
  }

  // For each variant, how many of each named weight or volume unit one of its sales units weighs with its packaging,
  // weighs without it and fills. A variant's figures are those of the items it is made of added up; a unit is left
  // out where one of those items does not have the figure
  async measuresPerSalesUnit(
    offeringVariantIds: string[],
    uomIds: (string | null)[],
  ): Promise<Map<string, LineMeasures>> {
    const variantIds = [...new Set(offeringVariantIds)];
    const result = new Map(variantIds.map((id) => [id, CatalogPricingDomainService.noMeasures()]));
    const units = await this.repository.findMeasureUnits([...new Set(uomIds.flatMap((id) => (id ? [id] : [])))]);
    if (units.length === 0) return result;

    const contents = await this.repository.findVariantContents(variantIds);
    for (const variantId of variantIds) {
      const held = CatalogPricingDomainService.heldPerSalesUnit(
        contents.filter((row) => row.offeringVariantId === variantId),
      );
      result.set(variantId, CatalogPricingDomainService.measuresIn(units, held));
    }
    return result;
  }

  // What is held, in grams and millilitres, counted in each given weight or volume unit
  private static measuresIn(units: MeasureUnitRow[], held: HeldPerSalesUnit): LineMeasures {
    const measures = CatalogPricingDomainService.noMeasures();
    for (const unit of units) {
      // One of the unit in grams or millilitres: the dimension's base unit's size, times the unit's own size in it
      const size = new Decimal(unit.measureBaseSize).times(unit.baseUomQty).div(unit.uomQty);
      const set = (measure: keyof LineMeasures, figure: Decimal | undefined) => {
        if (figure !== undefined) measures[measure].set(unit.uomId, figure.div(size).toString());
      };
      if (unit.measure === UomMeasureValues.WEIGHT) {
        set(LineMeasureValues.GROSS_WEIGHT, held.grossWeight);
        set(LineMeasureValues.NET_WEIGHT, held.netWeight);
      } else {
        set(LineMeasureValues.VOLUME, held.volume);
      }
    }
    return measures;
  }

  // The cost of one sales unit: what the shipping site values the stock it holds at, each item for the stock units
  // of it, to a minor unit. Unknown when the variant is made of nothing or the site has no value for one of its items
  private static costPerSalesUnit(
    made: VariantContentRow[],
    valuedAt: (inventoryItemId: string) => bigint | undefined,
  ): bigint | null {
    if (made.length === 0) return null;
    let cost = new Decimal(0);
    for (const row of made) {
      const value = valuedAt(row.inventoryItemId);
      if (value === undefined || row.stockUnitsPerItemUnit === null) return null;
      cost = cost.plus(new Decimal(row.quantity).times(row.stockUnitsPerItemUnit).times(value.toString()));
    }
    return BigInt(cost.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
  }

  // Adds up what the items of one variant weigh and fill. An item in a pack with its own weight or volume counts the
  // pack's; otherwise the item's own per stock unit, for the stock units the line comes to. Net weight is always the
  // item's own, a pack adding only packaging
  private static heldPerSalesUnit(rows: VariantContentRow[]): HeldPerSalesUnit {
    const sum = (figureOf: (row: VariantContentRow) => Decimal | undefined): Decimal | undefined => {
      let total = new Decimal(0);
      for (const row of rows) {
        const figure = figureOf(row);
        if (figure === undefined) return undefined;
        total = total.plus(figure);
      }
      return rows.length === 0 ? undefined : total;
    };
    const perStockUnit = (row: VariantContentRow, figure: number | null) =>
      figure === null || row.stockUnitsPerItemUnit === null
        ? undefined
        : new Decimal(row.quantity).times(row.stockUnitsPerItemUnit).times(figure);
    const perPack = (row: VariantContentRow, pack: number | null, own: number | null) =>
      pack === null ? perStockUnit(row, own) : new Decimal(row.quantity).times(pack);
    return {
      grossWeight: sum((row) => perPack(row, row.packWeight, row.itemWeight)),
      netWeight: sum((row) => perStockUnit(row, row.itemNetWeight)),
      volume: sum((row) => perPack(row, row.packVolume, row.itemVolume)),
    };
  }

  // Whether an element's amount is per a weight or a volume, or its scales are counted in one
  private static isMeasured(element: EngineElement): boolean {
    const measures = [measureOfCalculation(element.calculation), measureOfScaleBasis(element.scaleBasis)];
    return measures.some((measure) => measure !== undefined && measure !== LineMeasureValues.QUANTITY);
  }

  private static noMeasures(): LineMeasures {
    return { GROSS_WEIGHT: new Map(), NET_WEIGHT: new Map(), VOLUME: new Map() };
  }

  private static factorOf(row: VariantUnitSizeRow): string | undefined {
    if (row.uomId === row.salesUomId) return '1';
    if (row.unitGroupId === row.salesGroupId) {
      return new Decimal(row.salesBaseUomQty)
        .times(row.unitUomQty)
        .div(new Decimal(row.salesUomQty).times(row.unitBaseUomQty))
        .toString();
    }
    if (row.itemLines !== 1 || row.itemQuantity === null) return undefined;
    if (row.stockUnitsPerItemUnit === null || row.stockUnitsPerUnit === null) return undefined;
    return new Decimal(row.itemQuantity).times(row.stockUnitsPerItemUnit).div(row.stockUnitsPerUnit).toString();
  }
}
