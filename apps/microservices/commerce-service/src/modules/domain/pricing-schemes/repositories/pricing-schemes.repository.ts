import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type NewPricingSchemeStep,
  type PriceCalculation,
  type PriceElementKind,
  type PriceElementSource,
  type PriceExclusionProcedure,
  type PriceScaleBasis,
  type PricingSchemeStepKind,
  priceElements,
  priceExclusionGroups,
  pricingSchemeExclusions,
  pricingSchemeSteps,
  pricingSchemes,
} from '@/db/schema';

export interface PricingSchemeStepRow {
  pricingSchemeId: string;
  stepNumber: number;
  kind: PricingSchemeStepKind;
  priceElementId: string | null;
  priceElementName: string | null;
  priceElementKind: PriceElementKind | null;
  priceElementSource: PriceElementSource | null;
  priceElementCalculation: PriceCalculation | null;
  priceElementScaleBasis: PriceScaleBasis | null;
  label: string | null;
  fromStepNumber: number | null;
  toStepNumber: number | null;
  isManual: boolean;
  isRequired: boolean;
  isStatistical: boolean;
}

export interface PricingSchemeExclusionRow {
  pricingSchemeId: string;
  procedure: PriceExclusionProcedure;
  priceExclusionGroupId: string;
  priceExclusionGroupName: string;
  secondPriceExclusionGroupId: string | null;
  secondPriceExclusionGroupName: string | null;
}

export interface SchemeExclusionInput {
  procedure: PriceExclusionProcedure;
  priceExclusionGroupId: string;
  secondPriceExclusionGroupId: string | null;
}

export interface SchemeElementRef {
  id: string;
  name: string;
  kind: PriceElementKind;
  calculation: PriceCalculation;
  scaleBasis: PriceScaleBasis;
  isActive: boolean;
}

export type SchemeStepInput = Pick<
  NewPricingSchemeStep,
  | 'stepNumber'
  | 'kind'
  | 'priceElementId'
  | 'label'
  | 'fromStepNumber'
  | 'toStepNumber'
  | 'isManual'
  | 'isRequired'
  | 'isStatistical'
>;

@Injectable()
export class PricingSchemesDomainRepository extends PrimaryBaseRepository<typeof pricingSchemes> {
  constructor(database: PrimaryDatabaseService) {
    super(database, pricingSchemes);
  }

  // Replaces a scheme's steps with the given ones
  async replaceSteps(schemeId: string, steps: SchemeStepInput[]): Promise<void> {
    await this.db.delete(pricingSchemeSteps).where(eq(pricingSchemeSteps.pricingSchemeId, schemeId));
    await this.db.insert(pricingSchemeSteps).values(steps.map((step) => ({ ...step, pricingSchemeId: schemeId })));
  }

  // Replaces a scheme's exclusion rules with the given ones, in the given order
  async replaceExclusions(schemeId: string, exclusions: SchemeExclusionInput[]): Promise<void> {
    await this.db.delete(pricingSchemeExclusions).where(eq(pricingSchemeExclusions.pricingSchemeId, schemeId));
    if (exclusions.length === 0) return;
    await this.db
      .insert(pricingSchemeExclusions)
      .values(exclusions.map((exclusion, index) => ({ ...exclusion, pricingSchemeId: schemeId, sortOrder: index })));
  }

  // The exclusion rules of the given schemes in the order they apply, with their groups' names
  async findExclusions(schemeIds: string[]): Promise<PricingSchemeExclusionRow[]> {
    if (schemeIds.length === 0) return [];
    const secondGroup = alias(priceExclusionGroups, 'second_group');
    return this.db
      .select({
        pricingSchemeId: pricingSchemeExclusions.pricingSchemeId,
        procedure: pricingSchemeExclusions.procedure,
        priceExclusionGroupId: pricingSchemeExclusions.priceExclusionGroupId,
        priceExclusionGroupName: priceExclusionGroups.name,
        secondPriceExclusionGroupId: pricingSchemeExclusions.secondPriceExclusionGroupId,
        secondPriceExclusionGroupName: secondGroup.name,
      })
      .from(pricingSchemeExclusions)
      .innerJoin(priceExclusionGroups, eq(priceExclusionGroups.id, pricingSchemeExclusions.priceExclusionGroupId))
      .leftJoin(secondGroup, eq(secondGroup.id, pricingSchemeExclusions.secondPriceExclusionGroupId))
      .where(inArray(pricingSchemeExclusions.pricingSchemeId, schemeIds))
      .orderBy(asc(pricingSchemeExclusions.pricingSchemeId), asc(pricingSchemeExclusions.sortOrder));
  }

  // How many of the given exclusion groups exist, read here rather than through their own module
  async countExclusionGroups(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    return this.db.$count(priceExclusionGroups, inArray(priceExclusionGroups.id, ids));
  }

  // The steps of the given schemes in step order, each with the price element it applies
  async findSteps(schemeIds: string[]): Promise<PricingSchemeStepRow[]> {
    if (schemeIds.length === 0) return [];
    return this.db
      .select({
        pricingSchemeId: pricingSchemeSteps.pricingSchemeId,
        stepNumber: pricingSchemeSteps.stepNumber,
        kind: pricingSchemeSteps.kind,
        priceElementId: pricingSchemeSteps.priceElementId,
        priceElementName: priceElements.name,
        priceElementKind: priceElements.kind,
        priceElementSource: priceElements.source,
        priceElementCalculation: priceElements.calculation,
        priceElementScaleBasis: priceElements.scaleBasis,
        label: pricingSchemeSteps.label,
        fromStepNumber: pricingSchemeSteps.fromStepNumber,
        toStepNumber: pricingSchemeSteps.toStepNumber,
        isManual: pricingSchemeSteps.isManual,
        isRequired: pricingSchemeSteps.isRequired,
        isStatistical: pricingSchemeSteps.isStatistical,
      })
      .from(pricingSchemeSteps)
      .leftJoin(priceElements, eq(priceElements.id, pricingSchemeSteps.priceElementId))
      .where(inArray(pricingSchemeSteps.pricingSchemeId, schemeIds))
      .orderBy(asc(pricingSchemeSteps.pricingSchemeId), asc(pricingSchemeSteps.stepNumber));
  }

  // The price elements a scheme's steps name, read here rather than through their own module
  async findElements(ids: string[]): Promise<SchemeElementRef[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({
        id: priceElements.id,
        name: priceElements.name,
        kind: priceElements.kind,
        calculation: priceElements.calculation,
        scaleBasis: priceElements.scaleBasis,
        isActive: priceElements.isActive,
      })
      .from(priceElements)
      .where(inArray(priceElements.id, ids));
  }

  // Reports which of the two unique keys another scheme already holds, in one pass
  async findConflicts(
    name: string,
    code: string | undefined,
    excludeId?: string,
  ): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
    const other = excludeId ? sql`${pricingSchemes.id} <> ${excludeId}` : sql`true`;
    const nameMatch = sql`lower(${pricingSchemes.name}) = lower(${name})`;
    const codeMatch = code ? sql`${pricingSchemes.code} = ${code}` : sql`false`;

    const [row] = await this.db
      .select({
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
      })
      .from(pricingSchemes)
      .where(sql`${other} and (${nameMatch} or ${codeMatch})`);

    return row ?? { nameTaken: false, codeTaken: false };
  }
}
