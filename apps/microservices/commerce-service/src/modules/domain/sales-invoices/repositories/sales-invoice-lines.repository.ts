import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, getColumns } from '@vritti/api-sdk/drizzle-orm';
import {
  type NewSalesInvoiceLine,
  type NewSalesInvoiceLineTax,
  type SalesInvoiceLine,
  type SalesInvoiceLineTax,
  salesInvoiceLines,
  salesInvoiceLineTaxes,
} from '@/db/schema';

@Injectable()
export class SalesInvoiceLinesDomainRepository extends PrimaryBaseRepository<typeof salesInvoiceLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesInvoiceLines);
  }

  // Inserts an invoice's lines in one statement, returning them in line order
  createMany(rows: NewSalesInvoiceLine[]): Promise<SalesInvoiceLine[]> {
    return this.db.insert(salesInvoiceLines).values(rows).returning();
  }

  // Inserts the lines' taxes per component in one statement
  async createTaxes(rows: NewSalesInvoiceLineTax[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(salesInvoiceLineTaxes).values(rows);
  }

  // Returns an invoice's lines in line order
  findByInvoice(salesInvoiceId: string): Promise<SalesInvoiceLine[]> {
    return this.findAllWithSelect<SalesInvoiceLine>({
      where: eq(salesInvoiceLines.salesInvoiceId, salesInvoiceId),
      orderBy: [asc(salesInvoiceLines.lineNumber)],
    });
  }

  // Returns the taxes of an invoice's lines, in line order and then component code
  findTaxesByInvoice(salesInvoiceId: string): Promise<SalesInvoiceLineTax[]> {
    return this.db
      .select(getColumns(salesInvoiceLineTaxes))
      .from(salesInvoiceLineTaxes)
      .innerJoin(salesInvoiceLines, eq(salesInvoiceLines.id, salesInvoiceLineTaxes.salesInvoiceLineId))
      .where(eq(salesInvoiceLines.salesInvoiceId, salesInvoiceId))
      .orderBy(asc(salesInvoiceLines.lineNumber), asc(salesInvoiceLineTaxes.componentCode));
  }
}
