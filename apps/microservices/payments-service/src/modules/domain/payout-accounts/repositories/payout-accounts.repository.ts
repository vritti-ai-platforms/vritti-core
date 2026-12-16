import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type PaymentGatewayConfigKind,
  type PayoutAccount,
  paymentGatewayConfigs,
  payoutAccounts,
  payoutChannels,
} from '@/db/schema';

export interface PayoutAccountHolder {
  legalEntityId: string;
}

export type PayoutAccountDetail = PayoutAccount & {
  gateway: { id: string; kind: PaymentGatewayConfigKind; gatewayCode: string };
  payoutChannelCount: number;
};

export type PayoutAccountCandidate = Pick<
  PayoutAccount,
  'bankAccountId' | 'paymentGatewayConfigId' | 'gatewayCode' | 'gatewayAccountId'
>;

const DETAIL_JOINS: RepositoryJoin[] = [
  {
    table: paymentGatewayConfigs,
    on: eq(paymentGatewayConfigs.id, payoutAccounts.paymentGatewayConfigId),
    type: 'inner',
  },
];

@Injectable()
export class PayoutAccountsDomainRepository extends PrimaryBaseRepository<typeof payoutAccounts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, payoutAccounts);
  }

  // Returns one payout account with its gateway and payout channel count
  async findDetailById(id: string): Promise<PayoutAccountDetail | undefined> {
    return this.findById<PayoutAccountDetail>(id, { select: this.selection(), joins: DETAIL_JOINS });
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

  // Reports in one pass whether the bank account already uses the gateway, and which legal entity holds the account id
  async findConflicts(
    candidate: PayoutAccountCandidate,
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
        legalEntityId: sql<
          string | null
        >`(array_agg(${payoutAccounts.legalEntityId}) filter (where ${accountMatch}))[1]`,
      })
      .from(payoutAccounts)
      .where(and(or(accountMatch, gatewayMatch), excludeId ? ne(payoutAccounts.id, excludeId) : undefined));
    const holder = row?.legalEntityId ? { legalEntityId: row.legalEntityId } : null;
    return { gatewayCodeTaken: row?.gatewayCodeTaken ?? false, gatewayAccountHolder: holder };
  }

  // Selects the payout account with its gateway and how many payout channels switch it on, shared by every read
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
}
