import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import { categories, categoryProperties, properties } from '@/db/schema';
import type { CategoryPropertySource } from '../dto/entity/category-property.dto';

export interface CategoryRef {
  id: string;
  name: string;
}

export interface AttachableProperty {
  id: string;
  name: string;
  isActive: boolean;
}

@Injectable()
export class CategoryPropertiesDomainRepository extends PrimaryBaseRepository<typeof categoryProperties> {
  constructor(database: PrimaryDatabaseService) {
    super(database, categoryProperties);
  }

  // Returns the category a property is being attached to
  async findCategory(id: string): Promise<CategoryRef | undefined> {
    const [row] = await this.db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);
    return row;
  }

  // Returns the property being attached
  async findProperty(id: string): Promise<AttachableProperty | undefined> {
    const [row] = await this.db
      .select({ id: properties.id, name: properties.name, isActive: properties.isActive })
      .from(properties)
      .where(eq(properties.id, id))
      .limit(1);
    return row;
  }

  // Returns the properties attached to a category or to any category above it, the highest category's first
  findApplied(categoryId: string): Promise<CategoryPropertySource[]> {
    const target = alias(categories, 'target');
    return this.db
      .select({
        id: categoryProperties.id,
        categoryId: categories.id,
        categoryName: categories.name,
        propertyId: properties.id,
        propertyCode: properties.code,
        propertyName: properties.name,
        propertyType: properties.type,
        isPropertyActive: properties.isActive,
        sortOrder: categoryProperties.sortOrder,
      })
      .from(categoryProperties)
      .innerJoin(categories, eq(categories.id, categoryProperties.categoryId))
      .innerJoin(properties, eq(properties.id, categoryProperties.propertyId))
      .innerJoin(target, sql`${categories.path} @> ${target.path}`)
      .where(eq(target.id, categoryId))
      .orderBy(sql`nlevel(${categories.path})`, asc(categoryProperties.sortOrder), asc(properties.name));
  }

  // Returns the next free position among a category's own properties
  async nextSortOrder(categoryId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number | null>`max(${categoryProperties.sortOrder})` })
      .from(categoryProperties)
      .where(eq(categoryProperties.categoryId, categoryId));
    return row.max === null ? 0 : row.max + 1;
  }
}
