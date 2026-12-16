import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq } from '@vritti/api-sdk/drizzle-orm';
import { type NewSalesInvoicePayment, type SalesInvoicePayment, salesInvoicePayments } from '@/db/schema';

@Injectable()
export class SalesInvoicePaymentsDomainRepository extends PrimaryBaseRepository<typeof salesInvoicePayments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesInvoicePayments);
  }

  // Records one payment received against an invoice
  async createOne(row: NewSalesInvoicePayment): Promise<SalesInvoicePayment> {
    const [payment] = await this.db.insert(salesInvoicePayments).values(row).returning();
    return payment;
  }

  // Returns the payments received against an invoice, oldest first
  findByInvoice(salesInvoiceId: string): Promise<SalesInvoicePayment[]> {
    return this.findAllWithSelect<SalesInvoicePayment>({
      where: eq(salesInvoicePayments.salesInvoiceId, salesInvoiceId),
      orderBy: [asc(salesInvoicePayments.paymentDate), asc(salesInvoicePayments.createdAt)],
    });
  }
}
