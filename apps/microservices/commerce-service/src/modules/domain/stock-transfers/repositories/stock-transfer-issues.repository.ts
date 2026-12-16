import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, isNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  partyTaxRegistrations,
  type StockTransferIssue,
  salesInvoices,
  stockTransferIssueLines,
  stockTransferIssueNumberSeq,
  stockTransferIssues,
  stockTransfers,
  taxJurisdictions,
} from '@/db/schema';

export type StockTransferIssueRow = StockTransferIssue & {
  transferNumber: string;
  salesInvoiceNumber: string | null;
  lineCount: number;
};

@Injectable()
export class StockTransferIssuesDomainRepository extends PrimaryBaseRepository<typeof stockTransferIssues> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockTransferIssues, { sequence: stockTransferIssueNumberSeq });
  }

  // Generates the next sequential issue number for the current month
  async generateIssueNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `STI-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Loads an issue with its transfer's number and how many lines it has
  findDetail(id: string): Promise<StockTransferIssueRow | undefined> {
    return this.findById<StockTransferIssueRow>(id, {
      select: this.selection(),
      joins: this.joins(),
    });
  }

  // Returns one page of a transfer's issues, with how many lines each has
  findForTable(options: {
    where: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: StockTransferIssueRow[]; count: number }> {
    return this.findAllAndCount<StockTransferIssueRow>({
      select: this.selection(),
      joins: this.joins(),
      ...options,
    });
  }

  // Returns the tax jurisdiction a registration is held in, if it names one
  async findRegistrationJurisdictionId(registrationId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ jurisdictionId: partyTaxRegistrations.jurisdictionId })
      .from(partyTaxRegistrations)
      .where(eq(partyTaxRegistrations.id, registrationId))
      .limit(1);
    return row ? row.jurisdictionId : null;
  }

  // The country's top-level tax jurisdiction named as an address's region, or null when the organization has none
  async findRegionJurisdictionId(countryCode: string, region: string): Promise<string | null> {
    const [row] = await this.db
      .select({ id: taxJurisdictions.id })
      .from(taxJurisdictions)
      .where(
        and(
          eq(taxJurisdictions.countryCode, countryCode),
          eq(taxJurisdictions.name, region),
          isNull(taxJurisdictions.parentId),
        ),
      )
      .limit(1);
    return row ? row.id : null;
  }

  // Holds the transfer for the rest of the transaction, so two issues or receipts of it run one after the other; an
  // advisory lock, as neither site may lock the other's rows
  async lockTransfer(transferId: string): Promise<void> {
    await this.db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${transferId}, 0))`);
  }

  // Moves the rest of the transaction to another site and its legal entity, as that site's own request would run: what
  // it writes is stamped with that site and legal entity and their policies test it. Transaction-local, so it ends with
  // the commit
  async enterSite(siteId: string, legalEntityId: string): Promise<void> {
    await this.db.execute(
      sql`select set_config('app.site_id', ${siteId}, true), set_config('app.le_id', ${legalEntityId}, true)`,
    );
  }

  // What every read of an issue selects
  private selection() {
    return {
      ...getColumns(stockTransferIssues),
      transferNumber: stockTransfers.transferNumber,
      salesInvoiceNumber: salesInvoices.invoiceNumber,
      lineCount: this.lineCount(),
    };
  }

  // The joins every read of an issue needs: its transfer, and the tax invoice raised for it, which both sites read
  private joins() {
    return [
      { table: stockTransfers, on: eq(stockTransfers.id, stockTransferIssues.stockTransferId), type: 'inner' as const },
      { table: salesInvoices, on: eq(salesInvoices.id, stockTransferIssues.salesInvoiceId) },
    ];
  }

  // Counts an issue's lines
  private lineCount() {
    return this.db.$count(stockTransferIssueLines, eq(stockTransferIssueLines.issueId, stockTransferIssues.id));
  }
}
