import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, getColumns, gte, inArray, isNull, lte, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type BilledCostCategory,
  billsDeliveryCost,
  type DeliveryCostCalculation,
  type DeliveryCostScale,
  type DeliveryCostUnit,
  deliveryCostScalesOf,
  inventoryItems,
  inventoryItemUomConversions,
  type LineMeasureFigures,
  type NewSupplierDeliveryCostScale,
  parties,
  type SupplierDeliveryCost,
  stockUnitsPerUnit,
  supplierDeliveryCostScales,
  supplierDeliveryCosts,
  supplierItems,
  supplierPoEnrollments,
  suppliers,
  uom,
  uomMeasures,
} from '@/db/schema';
import type { SupplierDeliveryCostView } from '../dto/entity/supplier-delivery-cost.dto';

// What tells one delivery cost of a supplier from another: who it is agreed with, the item it is for (none = every
// item), what it is, how it is charged and in which order currency
export type DeliveryCostKey = {
  purchasingOrgId: string;
  supplierId: string;
  supplierItemId: string | null;
  category: BilledCostCategory;
  calculation: DeliveryCostCalculation;
  currencyCode: string;
};

// A supplier's delivery cost as it applies to one item in one unit: with its breaks, and how many stock units of the
// item one of that unit and one of the cost's own unit come to (null where the item can't be counted in it)
export type ItemDeliveryCostTerm = SupplierDeliveryCost & {
  scales: DeliveryCostScale[];
  stockUnitsPerLineUnit: string | null;
  // The term's own unit as the item meets it; null for a term with no unit
  costUnit: DeliveryCostUnit | null;
  // What the item weighs and fills, a stock unit of it and one of the unit asked for
  figures: LineMeasureFigures;
  supplierCurrencyCode: string | null;
};

const itemUnit = alias(uom, 'delivery_cost_item_unit');
const lineUnit = alias(uom, 'delivery_cost_line_unit');
const payee = alias(suppliers, 'delivery_cost_payee');
const payeeParty = alias(parties, 'delivery_cost_payee_party');

@Injectable()
export class SupplierDeliveryCostsDomainRepository extends PrimaryBaseRepository<typeof supplierDeliveryCosts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierDeliveryCosts);
  }

  // Replaces a delivery cost's breaks with the given ones, in the caller's transaction
  async replaceScales(deliveryCostId: string, scales: Omit<NewSupplierDeliveryCostScale, 'deliveryCostId'>[]) {
    await this.db
      .delete(supplierDeliveryCostScales)
      .where(eq(supplierDeliveryCostScales.deliveryCostId, deliveryCostId));
    if (scales.length === 0) return;
    await this.db.insert(supplierDeliveryCostScales).values(scales.map((scale) => ({ ...scale, deliveryCostId })));
  }

  // Ends a delivery cost on a day
  async endOn(id: string, validTo: string): Promise<void> {
    await this.db.update(supplierDeliveryCosts).set({ validTo }).where(eq(supplierDeliveryCosts.id, id));
  }

  // One page of a supplier's delivery costs in a purchasing organization, each with its breaks, the item it is for and
  // who is paid
  findForTable(
    supplierId: string,
    purchasingOrgId: string,
    today: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierDeliveryCostView[]; count: number }> {
    return this.findAllAndCount<SupplierDeliveryCostView>({
      select: this.selection(today),
      joins: this.joins(),
      ...options,
      where: and(
        eq(supplierDeliveryCosts.supplierId, supplierId),
        eq(supplierDeliveryCosts.purchasingOrganizationId, purchasingOrgId),
        options.where,
      ),
    });
  }

  // Whether a supplier may bill a cost of the category besides the supplier of the goods
  async isBiller(supplierId: string, category: BilledCostCategory): Promise<boolean> {
    return (await this.db.$count(suppliers, and(eq(suppliers.id, supplierId), billsDeliveryCost(category)))) > 0;
  }

  // A supplier's delivery costs of one kind whose dates meet a period, another than the one named
  findOverlapping(key: DeliveryCostKey, validFrom: string, validTo: string | null, exceptId?: string) {
    return this.db
      .select()
      .from(supplierDeliveryCosts)
      .where(
        and(
          eq(supplierDeliveryCosts.purchasingOrganizationId, key.purchasingOrgId),
          eq(supplierDeliveryCosts.supplierId, key.supplierId),
          key.supplierItemId
            ? eq(supplierDeliveryCosts.supplierItemId, key.supplierItemId)
            : isNull(supplierDeliveryCosts.supplierItemId),
          eq(supplierDeliveryCosts.category, key.category),
          eq(supplierDeliveryCosts.calculation, key.calculation),
          eq(supplierDeliveryCosts.currencyCode, key.currencyCode),
          or(isNull(supplierDeliveryCosts.validTo), gte(supplierDeliveryCosts.validTo, validFrom)),
          validTo ? lte(supplierDeliveryCosts.validFrom, validTo) : undefined,
          exceptId ? ne(supplierDeliveryCosts.id, exceptId) : undefined,
        ),
      )
      .orderBy(supplierDeliveryCosts.validFrom);
  }

  // The delivery costs in force on a day that the given suppliers charge in a purchasing organization on an item
  // ordered in a unit: those for everything ordered from them and those for that item in that unit
  async findTermsForItem(filter: {
    supplierIds: string[];
    purchasingOrgId: string;
    inventoryItemId: string;
    uomId: string;
    onDate: string;
  }): Promise<ItemDeliveryCostTerm[]> {
    if (filter.supplierIds.length === 0) return [];
    const item = { id: inventoryItems.id, uomId: inventoryItems.uomId };
    const rows = await this.db
      .select({
        term: getColumns(supplierDeliveryCosts),
        scales: deliveryCostScalesOf(supplierDeliveryCosts.id),
        stockUnitsPerLineUnit: stockUnitsPerUnit(item, lineUnit),
        stockUnitsPerCostUnit: sql<
          string | null
        >`case when ${supplierDeliveryCosts.uomId} is null then null else ${stockUnitsPerUnit(item, uom)} end`,
        costUnitMeasure: uomMeasures.standardCode,
        costUnitBaseUomQty: uom.baseUomQty,
        costUnitUomQty: uom.uomQty,
        weight: inventoryItems.weight,
        netWeight: inventoryItems.netWeight,
        volume: inventoryItems.volume,
        packWeight: inventoryItemUomConversions.weight,
        packVolume: inventoryItemUomConversions.volume,
        supplierCurrencyCode: supplierPoEnrollments.currencyCode,
      })
      .from(supplierDeliveryCosts)
      .innerJoin(inventoryItems, eq(inventoryItems.id, filter.inventoryItemId))
      .innerJoin(lineUnit, eq(lineUnit.id, filter.uomId))
      .leftJoin(
        inventoryItemUomConversions,
        and(
          eq(inventoryItemUomConversions.inventoryItemId, filter.inventoryItemId),
          eq(inventoryItemUomConversions.uomId, filter.uomId),
        ),
      )
      .leftJoin(uom, eq(uom.id, supplierDeliveryCosts.uomId))
      .leftJoin(uomMeasures, eq(uomMeasures.id, uom.measureId))
      .leftJoin(supplierItems, eq(supplierItems.id, supplierDeliveryCosts.supplierItemId))
      .leftJoin(
        supplierPoEnrollments,
        and(
          eq(supplierPoEnrollments.supplierId, supplierDeliveryCosts.supplierId),
          eq(supplierPoEnrollments.purchasingOrganizationId, supplierDeliveryCosts.purchasingOrganizationId),
        ),
      )
      .where(
        and(
          inArray(supplierDeliveryCosts.supplierId, filter.supplierIds),
          eq(supplierDeliveryCosts.purchasingOrganizationId, filter.purchasingOrgId),
          lte(supplierDeliveryCosts.validFrom, filter.onDate),
          or(isNull(supplierDeliveryCosts.validTo), gte(supplierDeliveryCosts.validTo, filter.onDate)),
          or(
            isNull(supplierDeliveryCosts.supplierItemId),
            and(eq(supplierItems.inventoryItemId, filter.inventoryItemId), eq(supplierItems.uomId, filter.uomId)),
          ),
        ),
      );
    return rows.map((row) => ({
      ...row.term,
      scales: row.scales,
      stockUnitsPerLineUnit: row.stockUnitsPerLineUnit,
      costUnit:
        row.costUnitBaseUomQty === null || row.costUnitUomQty === null
          ? null
          : {
              stockUnitsPerUnit: row.stockUnitsPerCostUnit,
              measure: row.costUnitMeasure,
              baseUomQty: row.costUnitBaseUomQty,
              uomQty: row.costUnitUomQty,
            },
      figures: {
        weight: row.weight,
        netWeight: row.netWeight,
        volume: row.volume,
        packWeight: row.packWeight,
        packVolume: row.packVolume,
        stockUnitsPerPack: row.stockUnitsPerLineUnit,
      },
      supplierCurrencyCode: row.supplierCurrencyCode,
    }));
  }

  // Whether a purchasing organization orders from a supplier
  async ordersFrom(supplierId: string, purchasingOrgId: string): Promise<boolean> {
    const count = await this.db.$count(
      supplierPoEnrollments,
      and(
        eq(supplierPoEnrollments.supplierId, supplierId),
        eq(supplierPoEnrollments.purchasingOrganizationId, purchasingOrgId),
      ),
    );
    return count > 0;
  }

  // Whether a supplier item is the supplier's
  async isItemOfSupplier(supplierItemId: string, supplierId: string): Promise<boolean> {
    const count = await this.db.$count(
      supplierItems,
      and(eq(supplierItems.id, supplierItemId), eq(supplierItems.supplierId, supplierId)),
    );
    return count > 0;
  }

  // A unit's symbol, decimals and the standard measure it belongs to, if any; nothing when the organization has no such unit
  async findCostUnit(uomId: string): Promise<{ symbol: string; decimals: number; measure: string | null } | undefined> {
    const [unit] = await this.db
      .select({ symbol: uom.symbol, decimals: uom.decimals, measure: uomMeasures.standardCode })
      .from(uom)
      .leftJoin(uomMeasures, eq(uomMeasures.id, uom.measureId))
      .where(eq(uom.id, uomId))
      .limit(1);
    return unit;
  }

  private selection(today: string) {
    return {
      id: supplierDeliveryCosts.id,
      supplierId: supplierDeliveryCosts.supplierId,
      supplierItemId: supplierDeliveryCosts.supplierItemId,
      itemName: inventoryItems.name,
      itemUomSymbol: itemUnit.symbol,
      category: supplierDeliveryCosts.category,
      calculation: supplierDeliveryCosts.calculation,
      wholeOrder: supplierDeliveryCosts.wholeOrder,
      distribution: supplierDeliveryCosts.distribution,
      amount: supplierDeliveryCosts.amount,
      percent: supplierDeliveryCosts.percent,
      uomId: supplierDeliveryCosts.uomId,
      uomSymbol: uom.symbol,
      currencyCode: supplierDeliveryCosts.currencyCode,
      payeeSupplierId: supplierDeliveryCosts.payeeSupplierId,
      payeeSupplierName: payeeParty.displayName,
      validFrom: supplierDeliveryCosts.validFrom,
      validTo: supplierDeliveryCosts.validTo,
      scales: deliveryCostScalesOf(supplierDeliveryCosts.id),
      isInForce: sql<boolean>`(${supplierDeliveryCosts.validFrom} <= ${today}::date and (${supplierDeliveryCosts.validTo} is null or ${supplierDeliveryCosts.validTo} >= ${today}::date))`,
    };
  }

  private joins(): RepositoryJoin[] {
    return [
      { table: supplierItems, on: eq(supplierItems.id, supplierDeliveryCosts.supplierItemId) },
      { table: inventoryItems, on: eq(inventoryItems.id, supplierItems.inventoryItemId) },
      { table: itemUnit, on: eq(itemUnit.id, supplierItems.uomId) },
      { table: uom, on: eq(uom.id, supplierDeliveryCosts.uomId) },
      { table: payee, on: eq(payee.id, supplierDeliveryCosts.payeeSupplierId) },
      { table: payeeParty, on: eq(payeeParty.id, payee.partyId) },
    ];
  }
}
