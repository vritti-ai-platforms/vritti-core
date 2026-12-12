import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, ne } from '@vritti/api-sdk/drizzle-orm';
import { type PartyFunction, type PartyFunctionType, partyFunctions } from '@/db/schema';

@Injectable()
export class PartyFunctionsDomainRepository extends PrimaryBaseRepository<typeof partyFunctions> {
  constructor(database: PrimaryDatabaseService) {
    super(database, partyFunctions);
  }

  // Returns the party functions attached to a given address
  async findByAddress(addressId: string): Promise<PartyFunction[]> {
    return this.db.select().from(partyFunctions).where(eq(partyFunctions.partyAddressId, addressId));
  }

  // Returns the party functions attached to a given relationship
  async findByRelationship(relationshipId: string): Promise<PartyFunction[]> {
    return this.db.select().from(partyFunctions).where(eq(partyFunctions.partyRelationshipId, relationshipId));
  }

  // Clears the primary flag on a party's other rows of the same function before flipping a new one to primary
  async clearPrimary(partyId: string, functionCode: PartyFunctionType, exceptId?: string): Promise<void> {
    const base = and(eq(partyFunctions.partyId, partyId), eq(partyFunctions.function, functionCode));
    const where = exceptId ? and(base, ne(partyFunctions.id, exceptId)) : base;
    await this.db.update(partyFunctions).set({ isPrimary: false }).where(where);
  }
}
