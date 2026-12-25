import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, gte, inArray, isNull, lte, or, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  catalogListings,
  catalogPriceRecords,
  categories,
  inventoryItemMrps,
  offerings,
  offeringVariants,
  priceElements,
  priceListMembers,
  priceSearchSequenceSteps,
  pricingSchemeSteps,
} from '@/db/schema';
import type { EngineElement, EngineRecord, EngineStep } from '../pricing/price-engine';

export interface PricingListingRow {
  listingId: string;
  offeringVariantId: string;
  offeringId: string;
  code: string;
  offeringName: string;
  categoryId: string | null;
  isSellable: boolean;
  deliveringSiteId: string | null;
  mrpAmount: bigint | null;
  mrpCurrencyCode: string | null;
}

// Reads what the price engine needs: a catalog's records and everything they are matched against
@Injectable()
export class CatalogPricingDomainRepository extends PrimaryBaseRepository<typeof catalogPriceRecords> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogPriceRecords);
  }

  // A pricing scheme's steps with each element and where that element's records are searched
  async findSchemeSteps(pricingSchemeId: string): Promise<EngineStep[]> {
    const steps = await this.db
      .select({
        stepNumber: pricingSchemeSteps.stepNumber,
        kind: pricingSchemeSteps.kind,
        label: pricingSchemeSteps.label,
        fromStepNumber: pricingSchemeSteps.fromStepNumber,
        elementId: priceElements.id,
        elementName: priceElements.name,
        elementKind: priceElements.kind,
        elementSource: priceElements.source,
        elementCalculation: priceElements.calculation,
        elementIsActive: priceElements.isActive,
        searchSequenceId: priceElements.priceSearchSequenceId,
      })
      .from(pricingSchemeSteps)
      .leftJoin(priceElements, eq(priceElements.id, pricingSchemeSteps.priceElementId))
      .where(eq(pricingSchemeSteps.pricingSchemeId, pricingSchemeId))
      .orderBy(asc(pricingSchemeSteps.stepNumber));

    const sequenceIds = [...new Set(steps.flatMap((step) => (step.searchSequenceId ? [step.searchSequenceId] : [])))];
    const searches =
      sequenceIds.length === 0
        ? []
        : await this.db
            .select({
              sequenceId: priceSearchSequenceSteps.priceSearchSequenceId,
              who: priceSearchSequenceSteps.who,
              what: priceSearchSequenceSteps.what,
            })
            .from(priceSearchSequenceSteps)
            .where(inArray(priceSearchSequenceSteps.priceSearchSequenceId, sequenceIds))
            .orderBy(asc(priceSearchSequenceSteps.priceSearchSequenceId), asc(priceSearchSequenceSteps.sortOrder));

    return steps
      .filter((step) => step.elementId === null || step.elementIsActive)
      .map((step) => {
        const element: EngineElement | null =
          step.elementId && step.elementName && step.elementKind && step.elementSource && step.elementCalculation
            ? {
                id: step.elementId,
                name: step.elementName,
                kind: step.elementKind,
                source: step.elementSource,
                calculation: step.elementCalculation,
                search: searches
                  .filter((search) => search.sequenceId === step.searchSequenceId)
                  .map((search) => ({ who: search.who, what: search.what })),
              }
            : null;
        return {
          stepNumber: step.stepNumber,
          kind: step.kind,
          element,
          label: step.label,
          fromStepNumber: step.fromStepNumber,
        };
      });
  }

  // A catalog's listings of the given variants, each with its offering, category and MRP
  async findListings(catalogId: string, variantCodes: string[]): Promise<PricingListingRow[]> {
    if (variantCodes.length === 0) return [];
    return this.db
      .select({
        listingId: catalogListings.id,
        offeringVariantId: offeringVariants.id,
        offeringId: offerings.id,
        code: offeringVariants.code,
        offeringName: offerings.name,
        categoryId: offerings.categoryId,
        isSellable: sql<boolean>`${catalogListings.isActive} and ${offeringVariants.isActive} and ${offeringVariants.isOfferingActive}`,
        deliveringSiteId: catalogListings.deliveringSiteId,
        mrpAmount: inventoryItemMrps.amount,
        mrpCurrencyCode: inventoryItemMrps.currencyCode,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .leftJoin(inventoryItemMrps, eq(inventoryItemMrps.id, catalogListings.inventoryItemMrpId))
      .where(and(eq(catalogListings.catalogId, catalogId), inArray(offeringVariants.code, variantCodes)))
      .orderBy(
        asc(offeringVariants.code),
        sql`${inventoryItemMrps.isCurrent} desc nulls last`,
        asc(catalogListings.id),
      );
  }

  // Each given category with its ancestors, nearest first
  async findCategoryChains(categoryIds: string[]): Promise<Map<string, string[]>> {
    const chains = new Map<string, string[]>();
    if (categoryIds.length === 0) return chains;
    const leaf = alias(categories, 'leaf');
    const rows = await this.db
      .select({ categoryId: leaf.id, ancestorId: categories.id })
      .from(categories)
      .innerJoin(leaf, sql`${categories.path} @> ${leaf.path}`)
      .where(inArray(leaf.id, categoryIds))
      .orderBy(asc(leaf.id), sql`nlevel(${categories.path}) desc`);
    for (const row of rows) {
      const chain = chains.get(row.categoryId);
      if (chain) chain.push(row.ancestorId);
      else chains.set(row.categoryId, [row.ancestorId]);
    }
    return chains;
  }

  // The price lists a party and a site are in for a catalog
  async findPriceListIds(catalogId: string, partyId: string | null, siteId: string | null): Promise<string[]> {
    const members = [
      partyId ? eq(priceListMembers.partyId, partyId) : undefined,
      siteId ? eq(priceListMembers.siteId, siteId) : undefined,
    ].filter((condition) => condition !== undefined);
    if (members.length === 0) return [];
    const rows = await this.db
      .select({ priceListId: priceListMembers.priceListId })
      .from(priceListMembers)
      .where(and(eq(priceListMembers.catalogId, catalogId), or(...members)));
    return [...new Set(rows.map((row) => row.priceListId))];
  }

  // A catalog's records for the given elements that are valid on a day
  async findRecords(catalogId: string, priceElementIds: string[], onDate: string): Promise<EngineRecord[]> {
    if (priceElementIds.length === 0) return [];
    return this.db
      .select({
        id: catalogPriceRecords.id,
        priceElementId: catalogPriceRecords.priceElementId,
        partyId: catalogPriceRecords.partyId,
        siteId: catalogPriceRecords.siteId,
        priceListId: catalogPriceRecords.priceListId,
        offeringVariantId: catalogPriceRecords.offeringVariantId,
        categoryId: catalogPriceRecords.categoryId,
        amount: catalogPriceRecords.amount,
        percent: catalogPriceRecords.percent,
      })
      .from(catalogPriceRecords)
      .where(
        and(
          eq(catalogPriceRecords.catalogId, catalogId),
          inArray(catalogPriceRecords.priceElementId, priceElementIds),
          lte(catalogPriceRecords.validFrom, onDate),
          or(isNull(catalogPriceRecords.validTo), gte(catalogPriceRecords.validTo, onDate)),
        ),
      );
  }
}
