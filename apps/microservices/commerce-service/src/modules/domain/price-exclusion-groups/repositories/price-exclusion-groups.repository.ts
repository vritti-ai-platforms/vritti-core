import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, getColumns, inArray, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { priceElements, priceExclusionGroupElements, priceExclusionGroups, pricingSchemeExclusions } from '@/db/schema';
import type { ExclusionGroupElementRow, PriceExclusionGroupRow } from '../dto/entity/price-exclusion-group.dto';

@Injectable()
export class PriceExclusionGroupsDomainRepository extends PrimaryBaseRepository<typeof priceExclusionGroups> {
  constructor(database: PrimaryDatabaseService) {
    super(database, priceExclusionGroups);
  }

  // Replaces a group's price elements with the given ones
  async replaceElements(groupId: string, priceElementIds: string[]): Promise<void> {
    await this.db
      .delete(priceExclusionGroupElements)
      .where(eq(priceExclusionGroupElements.priceExclusionGroupId, groupId));
    await this.db
      .insert(priceExclusionGroupElements)
      .values(priceElementIds.map((priceElementId) => ({ priceExclusionGroupId: groupId, priceElementId })));
  }

  async findDetailById(id: string): Promise<PriceExclusionGroupRow | undefined> {
    return this.findById<PriceExclusionGroupRow>(id, { select: this.selection() });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PriceExclusionGroupRow[]; count: number }> {
    return this.findAllAndCount<PriceExclusionGroupRow>({ select: this.selection(), ...options });
  }

  // The price elements of the given groups, by name
  async findElements(groupIds: string[]): Promise<ExclusionGroupElementRow[]> {
    if (groupIds.length === 0) return [];
    return this.db
      .select({
        priceExclusionGroupId: priceExclusionGroupElements.priceExclusionGroupId,
        priceElementId: priceElements.id,
        priceElementName: priceElements.name,
        priceElementKind: priceElements.kind,
      })
      .from(priceExclusionGroupElements)
      .innerJoin(priceElements, eq(priceElements.id, priceExclusionGroupElements.priceElementId))
      .where(inArray(priceExclusionGroupElements.priceExclusionGroupId, groupIds))
      .orderBy(asc(priceElements.name));
  }

  // How many of the given price elements exist, read here rather than through their own module
  async countElements(priceElementIds: string[]): Promise<number> {
    return this.db.$count(priceElements, inArray(priceElements.id, priceElementIds));
  }

  // Reports which of the two unique keys another group already holds, in one pass
  async findConflicts(
    name: string,
    code: string | undefined,
    excludeId?: string,
  ): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
    const other = excludeId ? sql`${priceExclusionGroups.id} <> ${excludeId}` : sql`true`;
    const nameMatch = sql`lower(${priceExclusionGroups.name}) = lower(${name})`;
    const codeMatch = code ? sql`${priceExclusionGroups.code} = ${code}` : sql`false`;

    const [row] = await this.db
      .select({
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
      })
      .from(priceExclusionGroups)
      .where(sql`${other} and (${nameMatch} or ${codeMatch})`);

    return row ?? { nameTaken: false, codeTaken: false };
  }

  private selection() {
    return {
      ...getColumns(priceExclusionGroups),
      schemeCount: this.db.$count(
        pricingSchemeExclusions,
        or(
          eq(pricingSchemeExclusions.priceExclusionGroupId, priceExclusionGroups.id),
          eq(pricingSchemeExclusions.secondPriceExclusionGroupId, priceExclusionGroups.id),
        ),
      ),
    };
  }
}
