import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, getColumns, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { parties, priceListMembers, priceLists } from '@/db/schema';
import type { PriceListMemberRow } from '../dto/entity/price-list-member.dto';

@Injectable()
export class PriceListMembersDomainRepository extends PrimaryBaseRepository<typeof priceListMembers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, priceListMembers);
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PriceListMemberRow[]; count: number }> {
    return this.findAllAndCount<PriceListMemberRow>({
      select: { ...getColumns(priceListMembers), priceListName: priceLists.name, partyName: parties.displayName },
      joins: this.joins(),
      ...options,
    });
  }

  // The price list a party or a site already has in a catalog, when it has one
  async findMembership(
    catalogId: string,
    member: { partyId: string } | { siteId: string },
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .select({ id: priceListMembers.id })
      .from(priceListMembers)
      .where(
        and(
          eq(priceListMembers.catalogId, catalogId),
          'partyId' in member
            ? eq(priceListMembers.partyId, member.partyId)
            : eq(priceListMembers.siteId, member.siteId),
        ),
      )
      .limit(1);
    return row;
  }

  // Whether an active price list and, when named, the party exist in this organization
  async refsExist(priceListId: string, partyId: string | undefined): Promise<boolean> {
    const [priceList] = await this.db
      .select({ id: priceLists.id })
      .from(priceLists)
      .where(and(eq(priceLists.id, priceListId), eq(priceLists.isActive, true)))
      .limit(1);
    if (!priceList) return false;
    if (!partyId) return true;
    const [party] = await this.db.select({ id: parties.id }).from(parties).where(eq(parties.id, partyId)).limit(1);
    return party !== undefined;
  }

  private joins(): RepositoryJoin[] {
    return [
      { table: priceLists, on: eq(priceLists.id, priceListMembers.priceListId), type: 'inner' },
      { table: parties, on: eq(parties.id, priceListMembers.partyId) },
    ];
  }
}
