import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, ne, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type LogisticsProviderAccount, logisticsProviderAccounts, logisticsProviderAssignments } from '@/db/schema';

export type LogisticsProviderAccountDetail = LogisticsProviderAccount & { assignmentCount: number };

@Injectable()
export class LogisticsProviderAccountDomainRepository extends PrimaryBaseRepository<typeof logisticsProviderAccounts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, logisticsProviderAccounts);
  }

  // The account with how many levels ship with it, shared by every read
  private detailSelection() {
    return {
      ...getColumns(logisticsProviderAccounts),
      assignmentCount: this.db.$count(
        logisticsProviderAssignments,
        eq(logisticsProviderAssignments.logisticsProviderAccountId, logisticsProviderAccounts.id),
      ),
    };
  }

  // Returns every account RLS lets the caller see, grouped by provider and then by label
  async findAllDetails(): Promise<LogisticsProviderAccountDetail[]> {
    return this.findAllWithSelect<LogisticsProviderAccountDetail>({
      select: this.detailSelection(),
      orderBy: [asc(logisticsProviderAccounts.providerCode), asc(logisticsProviderAccounts.label)],
    });
  }

  // Returns one page of the accounts the caller may see with the total, newest first unless the caller sorts
  async findForTable(params: {
    where: SQL | undefined;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: LogisticsProviderAccountDetail[]; count: number }> {
    return this.findAllAndCount<LogisticsProviderAccountDetail>({
      select: this.detailSelection(),
      where: params.where,
      orderBy: params.orderBy.length > 0 ? params.orderBy : [desc(logisticsProviderAccounts.createdAt)],
      limit: params.limit,
      offset: params.offset,
    });
  }

  // Returns one account with its assignment count
  async findDetailById(id: string): Promise<LogisticsProviderAccountDetail | undefined> {
    return this.findById<LogisticsProviderAccountDetail>(id, { select: this.detailSelection() });
  }

  // Returns the provider's account the webhook code names; RLS keeps the lookup inside the organization
  async findByWebhookCode(providerCode: string, webhookCode: string): Promise<LogisticsProviderAccount | undefined> {
    return this.model.findFirst({ where: { providerCode, webhookCode } });
  }

  // Reports in one pass whether the provider already has an account with the label, and one with the webhook code;
  // RLS keeps the check inside the organization
  async findConflicts(
    candidate: { providerCode: string; label?: string; webhookCode?: string },
    excludeId?: string,
  ): Promise<{ labelTaken: boolean; webhookCodeTaken: boolean }> {
    const sameProvider = and(
      eq(logisticsProviderAccounts.providerCode, candidate.providerCode),
      excludeId ? ne(logisticsProviderAccounts.id, excludeId) : undefined,
    );
    const [labelTaken, webhookCodeTaken] = await Promise.all([
      candidate.label === undefined
        ? false
        : this.exists(and(sameProvider, eq(logisticsProviderAccounts.label, candidate.label)) as SQL),
      candidate.webhookCode === undefined
        ? false
        : this.exists(and(sameProvider, eq(logisticsProviderAccounts.webhookCode, candidate.webhookCode)) as SQL),
    ]);
    return { labelTaken, webhookCodeTaken };
  }
}
