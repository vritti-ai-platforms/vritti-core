import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { type StructureOwner, structureReferences } from '@/db/schema';

@Injectable()
export class StructureReferencesRepository {
  constructor(private readonly database: PrimaryDatabaseService) {}

  // The tables still holding rows of a site, legal entity or purchasing organization, by table name
  async findReferencingTables(owner: StructureOwner, ownerId: string): Promise<string[]> {
    const result = await this.database.drizzleClient.execute<{ tables: string[] | null }>(
      sql`select ${structureReferences(owner, ownerId)} as tables`,
    );
    return result.rows[0]?.tables ?? [];
  }
}
