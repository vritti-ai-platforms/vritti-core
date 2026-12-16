import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type NewPartyIdentifier, type Party, type PartyIdentifier, parties, partyIdentifiers } from '@/db/schema';

@Injectable()
export class PartyIdentifiersDomainRepository extends PrimaryBaseRepository<typeof partyIdentifiers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, partyIdentifiers);
  }

  // Returns paginated identifiers filtered by an already-built where clause
  findForTable(options: { where?: SQL; orderBy?: SQL[]; limit?: number; offset?: number }): Promise<{
    result: PartyIdentifier[];
    count: number;
  }> {
    return this.findAllAndCount({
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns the owning party's type and country, or undefined if the party does not exist
  async findParty(partyId: string): Promise<Pick<Party, 'partyType' | 'countryCode'> | undefined> {
    const [row] = await this.db
      .select({ partyType: parties.partyType, countryCode: parties.countryCode })
      .from(parties)
      .where(eq(parties.id, partyId))
      .limit(1);
    return row;
  }

  // Looks up an identifier by type and value within the org
  async findByTypeValue(idType: string, idValue: string): Promise<PartyIdentifier | undefined> {
    const [row] = await this.db
      .select()
      .from(partyIdentifiers)
      .where(and(eq(partyIdentifiers.idType, idType), eq(partyIdentifiers.idValue, idValue)))
      .limit(1);
    return row as PartyIdentifier | undefined;
  }

  // Inserts a party identifier row
  async add(data: NewPartyIdentifier): Promise<PartyIdentifier> {
    const [row] = await this.db.insert(partyIdentifiers).values(data).returning();
    return row as PartyIdentifier;
  }

  // Deletes an identifier row
  async remove(id: string): Promise<void> {
    await this.db.delete(partyIdentifiers).where(eq(partyIdentifiers.id, id));
  }
}
