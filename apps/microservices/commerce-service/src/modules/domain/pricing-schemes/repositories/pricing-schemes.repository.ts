import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type NewPricingSchemeStep,
  type PriceCalculation,
  type PriceElementKind,
  type PriceElementSource,
  type PricingSchemeStepKind,
  priceElements,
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
  label: string | null;
  fromStepNumber: number | null;
}

export interface SchemeElementRef {
  id: string;
  name: string;
  kind: PriceElementKind;
  calculation: PriceCalculation;
  isActive: boolean;
}

export type SchemeStepInput = Pick<
  NewPricingSchemeStep,
  'stepNumber' | 'kind' | 'priceElementId' | 'label' | 'fromStepNumber'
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
        label: pricingSchemeSteps.label,
        fromStepNumber: pricingSchemeSteps.fromStepNumber,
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
        isActive: priceElements.isActive,
      })
      .from(priceElements)
      .where(inArray(priceElements.id, ids));
  }

  // The id of the pricing scheme holding a code, when one does
  async findIdByCode(code: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ id: pricingSchemes.id })
      .from(pricingSchemes)
      .where(eq(pricingSchemes.code, code))
      .limit(1);
    return row?.id;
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
