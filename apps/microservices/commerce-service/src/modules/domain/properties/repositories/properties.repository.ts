import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, getColumns, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  categoryProperties,
  offeringProperties,
  offeringPropertyValues,
  offeringVariantPropertyValues,
  properties,
  propertyAllowedNumbers,
  propertyValues,
  uomDimensions,
} from '@/db/schema';
import type { PropertySource } from '../dto/entity/property.dto';

export interface PropertyUnitGroup {
  id: string;
  name: string;
  isPhysical: boolean;
}

@Injectable()
export class PropertiesDomainRepository extends PrimaryBaseRepository<typeof properties> {
  constructor(database: PrimaryDatabaseService) {
    super(database, properties);
  }

  // Returns a page of properties with their unit group and how widely each is used
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PropertySource[]; count: number }> {
    return this.findAllAndCount<PropertySource>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // Returns one property with its unit group and how widely it is used
  findDetail(id: string): Promise<PropertySource | undefined> {
    return this.findById<PropertySource>(id, { select: this.selection(), joins: this.joins() });
  }

  // Reports which of the two unique keys another property of the organization already holds, in one pass
  async findConflicts(
    name: string,
    code: string,
    excludeId?: string,
  ): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
    const nameMatch = sql`lower(${properties.name}) = lower(${name})`;
    const codeMatch = sql`${properties.code} = ${code}`;
    const [row] = await this.db
      .select({
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
      })
      .from(properties)
      .where(and(or(nameMatch, codeMatch), excludeId ? ne(properties.id, excludeId) : undefined));
    return row ?? { nameTaken: false, codeTaken: false };
  }

  // Returns the unit group a number property measures in
  async findUnitGroup(id: string): Promise<PropertyUnitGroup | undefined> {
    const [row] = await this.db
      .select({ id: uomDimensions.id, name: uomDimensions.name, isPhysical: uomDimensions.isPhysical })
      .from(uomDimensions)
      .where(eq(uomDimensions.id, id))
      .limit(1);
    return row;
  }

  // Returns the next free position among the organization's properties
  async nextSortOrder(): Promise<number> {
    const [row] = await this.db.select({ max: sql<number | null>`max(${properties.sortOrder})` }).from(properties);
    return row.max === null ? 0 : row.max + 1;
  }

  // Selects a property with its unit group's name, its list sizes and its use by categories, offerings and variants
  private selection() {
    return {
      ...getColumns(properties),
      unitGroupName: uomDimensions.name,
      valueCount: this.db.$count(propertyValues, eq(propertyValues.propertyId, properties.id)),
      allowedNumberCount: this.db.$count(propertyAllowedNumbers, eq(propertyAllowedNumbers.propertyId, properties.id)),
      categoryCount: this.db.$count(categoryProperties, eq(categoryProperties.propertyId, properties.id)),
      offeringCount: this.db.$count(offeringProperties, eq(offeringProperties.propertyId, properties.id)),
      valueUseCount: sql<number>`${this.db.$count(
        offeringPropertyValues,
        eq(offeringPropertyValues.propertyId, properties.id),
      )} + ${this.db.$count(offeringVariantPropertyValues, eq(offeringVariantPropertyValues.propertyId, properties.id))}`.mapWith(
        Number,
      ),
    };
  }

  private joins(): RepositoryJoin[] {
    return [{ table: uomDimensions, on: eq(uomDimensions.id, properties.uomDimensionId), type: 'left' }];
  }
}
