import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, getColumns, inArray } from '@vritti/api-sdk/drizzle-orm';
import {
  type CustomerBillingLine,
  type CustomerBillingLineTax,
  customerBillingLines,
  customerBillingLineTaxes,
  type NewCustomerBillingLine,
  type NewCustomerBillingLineTax,
} from '@/db/schema';

@Injectable()
export class CustomerBillingLinesDomainRepository extends PrimaryBaseRepository<typeof customerBillingLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, customerBillingLines);
  }

  // Inserts an invoice's lines in one statement, returning them in line order
  createMany(rows: NewCustomerBillingLine[]): Promise<CustomerBillingLine[]> {
    return this.db.insert(customerBillingLines).values(rows).returning();
  }

  // Inserts the lines' taxes per component in one statement
  async createTaxes(rows: NewCustomerBillingLineTax[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(customerBillingLineTaxes).values(rows);
  }

  // Returns an invoice's lines in line order
  findByInvoice(customerBillingId: string): Promise<CustomerBillingLine[]> {
    return this.findAllWithSelect<CustomerBillingLine>({
      where: eq(customerBillingLines.customerBillingId, customerBillingId),
      orderBy: [asc(customerBillingLines.lineNumber)],
    });
  }

  // Returns the credit note lines correcting the given invoice lines
  findCorrecting(lineIds: string[]): Promise<CustomerBillingLine[]> {
    return this.findAllWithSelect<CustomerBillingLine>({
      where: inArray(customerBillingLines.correctsLineId, lineIds),
      orderBy: [asc(customerBillingLines.createdAt)],
    });
  }

  // Returns the taxes of the given lines
  findTaxesOfLines(lineIds: string[]): Promise<CustomerBillingLineTax[]> {
    return this.db
      .select(getColumns(customerBillingLineTaxes))
      .from(customerBillingLineTaxes)
      .where(inArray(customerBillingLineTaxes.customerBillingLineId, lineIds));
  }

  // Returns the taxes of an invoice's lines, in line order and then component code
  findTaxesByInvoice(customerBillingId: string): Promise<CustomerBillingLineTax[]> {
    return this.db
      .select(getColumns(customerBillingLineTaxes))
      .from(customerBillingLineTaxes)
      .innerJoin(customerBillingLines, eq(customerBillingLines.id, customerBillingLineTaxes.customerBillingLineId))
      .where(eq(customerBillingLines.customerBillingId, customerBillingId))
      .orderBy(asc(customerBillingLines.lineNumber), asc(customerBillingLineTaxes.componentCode));
  }
}
