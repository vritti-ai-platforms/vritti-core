import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, getColumns, inArray } from '@vritti/api-sdk/drizzle-orm';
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

  // Returns the credit note lines correcting the given invoice lines
  findCorrecting(lineIds: string[]): Promise<SalesInvoiceLine[]> {
    return this.findAllWithSelect<SalesInvoiceLine>({
      where: inArray(salesInvoiceLines.correctsLineId, lineIds),
      orderBy: [asc(salesInvoiceLines.createdAt)],
    });
  }

  // Returns the taxes of the given lines
  findTaxesOfLines(lineIds: string[]): Promise<SalesInvoiceLineTax[]> {
    return this.db
      .select(getColumns(salesInvoiceLineTaxes))
      .from(salesInvoiceLineTaxes)
      .where(inArray(salesInvoiceLineTaxes.salesInvoiceLineId, lineIds));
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
