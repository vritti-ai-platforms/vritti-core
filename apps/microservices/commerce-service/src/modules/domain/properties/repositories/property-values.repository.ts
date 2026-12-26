import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type NewPropertyValue,
  offeringPropertyValues,
  offeringVariantPropertyValues,
  type PropertyValue,
  propertyValues,
} from '@/db/schema';
import type { PropertyValueSource } from '../dto/entity/property.dto';

@Injectable()
export class PropertyValuesDomainRepository extends PrimaryBaseRepository<typeof propertyValues> {
  constructor(database: PrimaryDatabaseService) {
    super(database, propertyValues);
  }

  // Returns a value list's entries in their order, each with how many offerings and variants hold it
  findValues(propertyId: string): Promise<PropertyValueSource[]> {
    return this.db
      .select({
        ...getColumns(propertyValues),
        useCount: sql<number>`${this.db.$count(
          offeringPropertyValues,
          eq(offeringPropertyValues.valueId, propertyValues.id),
        )} + ${this.db.$count(offeringVariantPropertyValues, eq(offeringVariantPropertyValues.valueId, propertyValues.id))}`.mapWith(
          Number,
        ),
      })
      .from(propertyValues)
      .where(eq(propertyValues.propertyId, propertyId))
      .orderBy(asc(propertyValues.sortOrder), asc(propertyValues.value));
  }

  // Returns which of the given entries belong to the property
  async findIdsOfProperty(propertyId: string, ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: propertyValues.id })
      .from(propertyValues)
      .where(and(eq(propertyValues.propertyId, propertyId), inArray(propertyValues.id, ids)));
    return rows.map((row) => row.id);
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
}
