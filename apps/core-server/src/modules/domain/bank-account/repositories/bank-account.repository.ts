import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { desc, eq, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type BankAccount, bankAccounts, payoutAccounts, payoutChannelBankAccounts } from '@/db/schema';

@Injectable()
export class BankAccountDomainRepository extends PrimaryBaseRepository<typeof bankAccounts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, bankAccounts);
  }

  // Finds a page of bank accounts with its total, newest first unless the caller sorts
  async findForTable(params: {
    where: SQL | undefined;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: BankAccount[]; count: number }> {
    return this.findAllAndCount({
      where: params.where,
      orderBy: params.orderBy.length > 0 ? params.orderBy : [desc(bankAccounts.createdAt)],
      limit: params.limit,
      offset: params.offset,
    });
  }

  // Finds a legal entity's bank accounts, newest first
  async findByLegalEntity(orgId: string, legalEntityId: string): Promise<BankAccount[]> {
    return this.model.findMany({
      where: { organizationId: orgId, legalEntityId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Finds every bank account of the organization, oldest first, for the move into commerce
  async findByOrg(orgId: string): Promise<BankAccount[]> {
    return this.model.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: 'asc' } });
  }

  // Finds the account that already holds this number at this branch for the legal entity
  async findDuplicate(
    legalEntityId: string,
    accountNumber: string,
    ifscCode: string,
  ): Promise<BankAccount | undefined> {
    return this.model.findFirst({
      where: { legalEntityId, accountNumber, ifscCode },
    });
  }

  // Counts the payout accounts and payout channels that use the bank account, in one query
  async countReferences(id: string): Promise<{ payoutAccounts: number; payoutChannels: number }> {
    const [row] = await this.db
      .select({
        payoutAccounts: this.db.$count(payoutAccounts, eq(payoutAccounts.bankAccountId, id)),
        payoutChannels: this.db.$count(payoutChannelBankAccounts, eq(payoutChannelBankAccounts.bankAccountId, id)),
      })
      .from(bankAccounts)
      .where(eq(bankAccounts.id, id));
    return { payoutAccounts: Number(row?.payoutAccounts ?? 0), payoutChannels: Number(row?.payoutChannels ?? 0) };
  }
}
