import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq } from '@vritti/api-sdk/drizzle-orm';
import { type CustomerBillingPayment, customerBillingPayments, type NewCustomerBillingPayment } from '@/db/schema';

@Injectable()
export class CustomerBillingPaymentsDomainRepository extends PrimaryBaseRepository<typeof customerBillingPayments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, customerBillingPayments);
  }

  // Records one payment received against an invoice
  async createOne(row: NewCustomerBillingPayment): Promise<CustomerBillingPayment> {
    const [payment] = await this.db.insert(customerBillingPayments).values(row).returning();
    return payment;
  }

  // Returns the payments received against an invoice, oldest first
  findByInvoice(customerBillingId: string): Promise<CustomerBillingPayment[]> {
    return this.findAllWithSelect<CustomerBillingPayment>({
      where: eq(customerBillingPayments.customerBillingId, customerBillingId),
      orderBy: [asc(customerBillingPayments.paymentDate), asc(customerBillingPayments.createdAt)],
    });
  }
}
