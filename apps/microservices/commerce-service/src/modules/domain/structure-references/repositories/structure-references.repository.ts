import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { type StructureOwner, structureReferences } from '@/db/schema';

@Injectable()
export class StructureReferencesRepository {
  constructor(private readonly database: PrimaryDatabaseService) {}

  // The tables still holding rows of a site, legal entity or purchasing organization (within another, when named), by
  // table name
  async findReferencingTables(
    owner: StructureOwner,
    ownerId: string,
    within: { owner: StructureOwner; ownerId: string } | undefined,
  ): Promise<string[]> {
    const result = await this.database.drizzleClient.execute<{ tables: string[] | null }>(
      sql`select ${structureReferences(owner, ownerId, within)} as tables`,
    );
    return result.rows[0]?.tables ?? [];
  }
}
