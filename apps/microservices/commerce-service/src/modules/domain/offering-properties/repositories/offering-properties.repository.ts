import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  categories,
  categoryProperties,
  heldValueLabelSql,
  heldValueSelection,
  type NewOfferingPropertyValue,
  offeringProperties,
  offeringPropertyValues,
  offerings,
  offeringVariantPropertyValues,
  offeringVariants,
  properties,
  propertyAllowedNumbers,
  propertyValues,
  sameHeldValueSql,
  uom,
} from '@/db/schema';
import type {
  AppliedPropertyRow,
  CategoryAppliedPropertyRow,
  LinkedPropertyRow,
  OfferingPropertyValueRow,
} from '../dto/entity/offering-property.dto';

export interface OfferingPropertiesOffering {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
}

@Injectable()
export class OfferingPropertiesDomainRepository extends PrimaryBaseRepository<typeof offeringProperties> {
  constructor(database: PrimaryDatabaseService) {
    super(database, offeringProperties);
  }

  // Returns the offering whose properties are read or changed
  async findOffering(offeringId: string): Promise<OfferingPropertiesOffering | undefined> {
    const [row] = await this.db
      .select({ id: offerings.id, code: offerings.code, name: offerings.name, categoryId: offerings.categoryId })
      .from(offerings)
      .where(eq(offerings.id, offeringId))
      .limit(1);
    return row;
  }

  // Returns one property as an offering sees it
  async findProperty(propertyId: string): Promise<AppliedPropertyRow | undefined> {
    const [row] = await this.db
      .select(this.propertySelection())
      .from(properties)
      .where(eq(properties.id, propertyId))
      .limit(1);
    return row;
  }

  // Returns the properties an offering gets from its category and every category above it, the highest first
  findCategoryApplied(categoryId: string): Promise<CategoryAppliedPropertyRow[]> {
    const leaf = alias(categories, 'leaf');
    return this.db
      .select({ ...this.propertySelection(), categoryName: categories.name })
      .from(categoryProperties)
      .innerJoin(categories, eq(categories.id, categoryProperties.categoryId))
      .innerJoin(properties, eq(properties.id, categoryProperties.propertyId))
      .innerJoin(leaf, sql`${categories.path} @> ${leaf.path}`)
      .where(eq(leaf.id, categoryId))
      .orderBy(sql`nlevel(${categories.path})`, asc(categoryProperties.sortOrder), asc(properties.name));
  }

  // Returns the properties chosen on the offering itself, with the variant mark, in their order
  findLinked(offeringId: string): Promise<LinkedPropertyRow[]> {
    return this.db
      .select({
        ...this.propertySelection(),
        linkId: offeringProperties.id,
        isVariant: offeringProperties.isVariant,
        sortOrder: offeringProperties.sortOrder,
      })
      .from(offeringProperties)
      .innerJoin(properties, eq(properties.id, offeringProperties.propertyId))
      .where(eq(offeringProperties.offeringId, offeringId))
      .orderBy(asc(offeringProperties.sortOrder), asc(properties.name));
  }

  // Returns every value the offering holds, each with how many of its variants hold the same value
  findValues(offeringId: string): Promise<OfferingPropertyValueRow[]> {
    const heldByVariants = this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(offeringVariantPropertyValues)
      .innerJoin(offeringVariants, eq(offeringVariants.id, offeringVariantPropertyValues.variantId))
      .where(
        and(
          eq(offeringVariants.offeringId, offeringId),
          eq(offeringVariantPropertyValues.propertyId, offeringPropertyValues.propertyId),
          sameHeldValueSql(offeringVariantPropertyValues, offeringPropertyValues),
        ),
      );
    return this.db
      .select({
        id: offeringPropertyValues.id,
        propertyId: offeringPropertyValues.propertyId,
        ...heldValueSelection(offeringPropertyValues),
        code: propertyValues.code,
        value: heldValueLabelSql(offeringPropertyValues),
        uomSymbol: uom.symbol,
        allowedNumberId: propertyAllowedNumbers.id,
        variantCount: sql<number>`(${heldByVariants})`.mapWith(Number),
      })
      .from(offeringPropertyValues)
      .innerJoin(properties, eq(properties.id, offeringPropertyValues.propertyId))
      .leftJoin(propertyValues, eq(propertyValues.id, offeringPropertyValues.valueId))
      .leftJoin(uom, eq(uom.id, offeringPropertyValues.uomId))
      .leftJoin(
        propertyAllowedNumbers,
        and(
          eq(propertyAllowedNumbers.propertyId, offeringPropertyValues.propertyId),
          eq(propertyAllowedNumbers.numberValue, offeringPropertyValues.numberValue),
          sql`${propertyAllowedNumbers.uomId} is not distinct from ${offeringPropertyValues.uomId}`,
        ),
      )
      .where(eq(offeringPropertyValues.offeringId, offeringId))
      .orderBy(
        asc(propertyValues.sortOrder),
        asc(offeringPropertyValues.baseNumberValue),
        asc(offeringPropertyValues.dateValue),
        asc(propertyValues.value),
      );
  }

  // Counts the offering's variants holding a value of the property
  async countVariantsHolding(offeringId: string, propertyId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(distinct ${offeringVariantPropertyValues.variantId})::int` })
      .from(offeringVariantPropertyValues)
      .innerJoin(offeringVariants, eq(offeringVariants.id, offeringVariantPropertyValues.variantId))
      .where(
        and(eq(offeringVariants.offeringId, offeringId), eq(offeringVariantPropertyValues.propertyId, propertyId)),
      );
    return row.count;
  }

  // Returns the next free position among the offering's chosen properties
  async nextSortOrder(offeringId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number | null>`max(${offeringProperties.sortOrder})` })
      .from(offeringProperties)
      .where(eq(offeringProperties.offeringId, offeringId));
    return row.max === null ? 0 : row.max + 1;
  }

  async insertValues(rows: NewOfferingPropertyValue[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(offeringPropertyValues).values(rows);
  }

  async deleteValues(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.delete(offeringPropertyValues).where(inArray(offeringPropertyValues.id, ids));
  }

  private propertySelection() {
    return {
      propertyId: properties.id,
      code: properties.code,
      name: properties.name,
      type: properties.type,
      uomDimensionId: properties.uomDimensionId,
      decimalPlaces: properties.decimalPlaces,
      isMultiValued: properties.isMultiValued,
      allowsOtherValues: properties.allowsOtherValues,
      allowedNumberCount: this.db.$count(propertyAllowedNumbers, eq(propertyAllowedNumbers.propertyId, properties.id)),
      trueLabel: properties.trueLabel,
      falseLabel: properties.falseLabel,
      isPropertyActive: properties.isActive,
    };
  }
}
