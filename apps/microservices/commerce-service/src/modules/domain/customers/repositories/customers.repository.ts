import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, getColumns, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type Customer, customers, orders, type PartyType, parties, paymentTerms } from '@/db/schema';

export type CustomerRow = Customer & {
  partyName: string;
  partyType: PartyType;
  paymentTermName: string | null;
};

@Injectable()
export class CustomersDomainRepository extends PrimaryBaseRepository<typeof customers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, customers);
  }

  async findDetailById(id: string): Promise<CustomerRow | undefined> {
    return this.findById<CustomerRow>(id, { select: this.selection(), joins: this.joins() });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: CustomerRow[]; count: number }> {
    return this.findAllAndCount<CustomerRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // A party as a customer of a sales organization through one channel, when it is one
  async findForChannel(
    salesOrganizationId: string,
    distributionChannelId: string,
    partyId: string,
  ): Promise<Customer | undefined> {
    return this.model.findFirst({ where: { salesOrganizationId, distributionChannelId, partyId } });
  }

  // The party a customer is to be, when it exists in this organization
  async findParty(id: string): Promise<{ id: string; displayName: string } | undefined> {
    const [row] = await this.db
      .select({ id: parties.id, displayName: parties.displayName })
      .from(parties)
      .where(eq(parties.id, id))
      .limit(1);
    return row;
  }

  // Whether a payment term of this organization exists, read here rather than through its own module
  async paymentTermExists(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: paymentTerms.id })
      .from(paymentTerms)
      .where(eq(paymentTerms.id, id))
      .limit(1);
    return row !== undefined;
  }

  // Whether the party has an order with the sales organization through the channel
  async hasOrders(customer: Customer): Promise<boolean> {
    const [row] = await this.db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.partyId, customer.partyId),
          eq(orders.salesOrganizationId, customer.salesOrganizationId),
          eq(orders.distributionChannelId, customer.distributionChannelId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  private selection() {
    return {
      ...getColumns(customers),
      partyName: parties.displayName,
      partyType: parties.partyType,
      paymentTermName: paymentTerms.name,
    };
  }

  private joins(): RepositoryJoin[] {
    return [
      { table: parties, on: eq(parties.id, customers.partyId), type: 'inner' },
      { table: paymentTerms, on: eq(paymentTerms.id, customers.paymentTermId) },
    ];
  }
}
