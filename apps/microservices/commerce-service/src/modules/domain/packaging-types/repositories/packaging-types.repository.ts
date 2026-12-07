import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type PackagingType, packagingTypeItems, packagingTypes } from '@/db/schema';

export type PackagingTypeWithItemCount = PackagingType & { itemCount: number };

@Injectable()
export class PackagingTypesDomainRepository extends PrimaryBaseRepository<typeof packagingTypes> {
  constructor(database: PrimaryDatabaseService) {
    super(database, packagingTypes);
  }

  // Returns a page of packaging types with how many items each uses
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PackagingTypeWithItemCount[]; count: number }> {
    return this.findAllAndCount<PackagingTypeWithItemCount>({ select: this.selection(), ...options });
  }

  // Returns one packaging type with how many items it uses
  findDetail(id: string): Promise<PackagingTypeWithItemCount | undefined> {
    return this.findById<PackagingTypeWithItemCount>(id, { select: this.selection() });
  }

  // Reports which of the given code and name another packaging type of the org already uses, in one pass
  async findConflicts(
    keys: { code?: string; name?: string },
    excludeId?: string,
  ): Promise<{ codeTaken: boolean; nameTaken: boolean }> {
    const codeMatch = keys.code === undefined ? sql`false` : sql`${packagingTypes.code} = ${keys.code}`;
    const nameMatch = keys.name === undefined ? sql`false` : sql`lower(${packagingTypes.name}) = lower(${keys.name})`;

    const [row] = await this.db
      .select({
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
      })
      .from(packagingTypes)
      .where(and(or(codeMatch, nameMatch), excludeId ? ne(packagingTypes.id, excludeId) : undefined));

    return row ?? { codeTaken: false, nameTaken: false };
  }

  // Selects a packaging type with the count of its items
  private selection() {
    return {
      ...getColumns(packagingTypes),
      itemCount: this.db.$count(packagingTypeItems, eq(packagingTypeItems.packagingTypeId, packagingTypes.id)),
    };
  }
}
