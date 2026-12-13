import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { legalEntities, type PayoutAccount, paymentGatewayConfigs, payoutAccounts, payoutChannels } from '@/db/schema';

export interface PayoutAccountHolder {
  legalEntityName: string;
}

export type PayoutAccountDetail = PayoutAccount & {
  gateway: { id: string; kind: 'PLATFORM' | 'ORG'; gatewayCode: string };
  payoutChannelCount: number;
};

const DETAIL_JOINS: RepositoryJoin[] = [
  {
    table: paymentGatewayConfigs,
    on: eq(paymentGatewayConfigs.id, payoutAccounts.paymentGatewayConfigId),
    type: 'inner',
  },
];

@Injectable()
export class PayoutAccountDomainRepository extends PrimaryBaseRepository<typeof payoutAccounts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, payoutAccounts);
  }

  // The payout account with its gateway and how many payout channels switch it on, shared by every read
  private selection() {
    return {
      ...getColumns(payoutAccounts),
      gateway: {
        id: paymentGatewayConfigs.id,
        kind: paymentGatewayConfigs.kind,
        gatewayCode: paymentGatewayConfigs.gatewayCode,
      },
      payoutChannelCount: this.db.$count(payoutChannels, eq(payoutChannels.payoutAccountId, payoutAccounts.id)),
    };
  }

  // Returns one page of payout accounts with the total, newest first unless the caller sorts
  async findForTable(params: {
    where: SQL | undefined;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PayoutAccountDetail[]; count: number }> {
    return this.findAllAndCount<PayoutAccountDetail>({
      select: this.selection(),
      joins: DETAIL_JOINS,
      where: params.where,
      orderBy: params.orderBy.length > 0 ? params.orderBy : [desc(payoutAccounts.createdAt)],
      limit: params.limit,
      offset: params.offset,
    });
  }

  // Returns every payout account of a legal entity across its bank accounts, oldest first
  async findByLegalEntity(legalEntityId: string): Promise<PayoutAccountDetail[]> {
    return this.findAllWithSelect<PayoutAccountDetail>({
      select: this.selection(),
      joins: DETAIL_JOINS,
      where: eq(payoutAccounts.legalEntityId, legalEntityId),
      orderBy: [asc(payoutAccounts.createdAt)],
    });
  }

  // Returns one payout account with its gateway and payout channel count
  async findDetailById(id: string): Promise<PayoutAccountDetail | undefined> {
    return this.findById<PayoutAccountDetail>(id, { select: this.selection(), joins: DETAIL_JOINS });
  }

  // Returns the payout accounts paying into a bank account
  async findByBankAccount(bankAccountId: string): Promise<PayoutAccount[]> {
    return this.model.findMany({ where: { bankAccountId } });
  }

  // Reports in one pass whether the bank account already uses the gateway, and which legal entity holds the gateway
  // account when another payout account already names it
  async findConflicts(
    candidate: Pick<PayoutAccount, 'bankAccountId' | 'paymentGatewayConfigId' | 'gatewayCode' | 'gatewayAccountId'>,
    excludeId?: string,
  ): Promise<{ gatewayCodeTaken: boolean; gatewayAccountHolder: PayoutAccountHolder | null }> {
    const accountMatch = and(
      eq(payoutAccounts.paymentGatewayConfigId, candidate.paymentGatewayConfigId),
      eq(payoutAccounts.gatewayAccountId, candidate.gatewayAccountId),
    );
    const gatewayMatch = and(
      eq(payoutAccounts.bankAccountId, candidate.bankAccountId),
      eq(payoutAccounts.gatewayCode, candidate.gatewayCode),
    );
    const [row] = await this.db
      .select({
        gatewayCodeTaken: sql<boolean>`coalesce(bool_or(${gatewayMatch}), false)`,
        legalEntityName: sql<string | null>`max(case when ${accountMatch} then ${legalEntities.name} end)`,
      })
      .from(payoutAccounts)
      .innerJoin(legalEntities, eq(legalEntities.id, payoutAccounts.legalEntityId))
      .where(and(or(accountMatch, gatewayMatch), excludeId ? ne(payoutAccounts.id, excludeId) : undefined));
    const holder = row?.legalEntityName ? { legalEntityName: row.legalEntityName } : null;
    return { gatewayCodeTaken: row?.gatewayCodeTaken ?? false, gatewayAccountHolder: holder };
  }
}
