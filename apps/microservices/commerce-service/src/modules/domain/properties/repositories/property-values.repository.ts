import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type NewPropertyValue,
  offeringPropertyValues,
  offeringVariantPropertyValues,
  type PropertyValue,
  propertyValues,
  uom,
} from '@/db/schema';
import type { PropertyValueSource } from '../dto/entity/property.dto';

@Injectable()
export class PropertyValuesDomainRepository extends PrimaryBaseRepository<typeof propertyValues> {
  constructor(database: PrimaryDatabaseService) {
    super(database, propertyValues);
  }

  // Returns a property's values in their order, each with its unit and how many offerings and variants hold it
  findValues(propertyId: string): Promise<PropertyValueSource[]> {
    return this.db
      .select(this.valueSelection())
      .from(propertyValues)
      .leftJoin(uom, eq(uom.id, propertyValues.uomId))
      .where(eq(propertyValues.propertyId, propertyId))
      .orderBy(
        asc(propertyValues.sortOrder),
        asc(propertyValues.baseNumberValue),
        asc(propertyValues.dateValue),
        asc(propertyValues.value),
      );
  }

  // Returns the values of a property carrying the given codes
  findValuesByCodes(propertyId: string, codes: string[]): Promise<PropertyValue[]> {
    if (codes.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(propertyValues)
      .where(and(eq(propertyValues.propertyId, propertyId), inArray(propertyValues.code, codes)));
  }

  // Returns the given values with the property each belongs to
  findValuesByIds(ids: string[]): Promise<PropertyValue[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.db.select().from(propertyValues).where(inArray(propertyValues.id, ids));
  }

  async createValues(rows: NewPropertyValue[]): Promise<PropertyValue[]> {
    if (rows.length === 0) return [];
    return this.db.insert(propertyValues).values(rows).returning();
  }

  async updateValue(id: string, data: Partial<Pick<PropertyValue, 'code' | 'value' | 'sortOrder'>>): Promise<void> {
    await this.db.update(propertyValues).set(data).where(eq(propertyValues.id, id));
  }

  async deleteValues(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.delete(propertyValues).where(inArray(propertyValues.id, ids));
  }

  // Selects a value with its unit's symbol and how many offerings and variants hold it
  private valueSelection() {
    return {
      ...getColumns(propertyValues),
      uomSymbol: uom.symbol,
      useCount: sql<number>`${this.db.$count(
        offeringPropertyValues,
        eq(offeringPropertyValues.valueId, propertyValues.id),
      )} + ${this.db.$count(offeringVariantPropertyValues, eq(offeringVariantPropertyValues.valueId, propertyValues.id))}`.mapWith(
        Number,
      ),
    };
  }
}
