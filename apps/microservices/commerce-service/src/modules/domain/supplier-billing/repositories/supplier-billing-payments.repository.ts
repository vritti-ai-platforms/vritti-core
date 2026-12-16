import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type NewSupplierBillingPayment,
  type SupplierBillingDocumentType,
  SupplierBillingDocumentTypeValues,
  type SupplierBillingPayment,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingPayments,
} from '@/db/schema';

// What a supplier invoice is owed in all, what its posted credit and debit notes change and what was paid, in minor units
export interface BillingBalance {
  totalAmount: bigint;
  creditedAmount: bigint;
  debitedAmount: bigint;
  paidAmount: bigint;
}

const qb = new QueryBuilder();
const notes = alias(supplierBilling, 'notes');

// What the posted notes of a kind correcting the outer invoice come to, 0 without any
function notesAmountSql(documentType: SupplierBillingDocumentType): SQL<bigint> {
  return sql<bigint>`coalesce((${qb
    .select({ total: sql`sum(${notes.totalAmount})` })
    .from(notes)
    .where(
      and(
        eq(notes.correctsBillingId, supplierBilling.id),
        eq(notes.documentType, documentType),
        eq(notes.status, SupplierBillingStatusValues.POSTED),
      ),
    )}), 0)`.mapWith(BigInt);
}

@Injectable()
export class SupplierBillingPaymentsDomainRepository extends PrimaryBaseRepository<typeof supplierBillingPayments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierBillingPayments);
  }

  // Records one payment made against a supplier invoice
  async createOne(row: NewSupplierBillingPayment): Promise<SupplierBillingPayment> {
    const [payment] = await this.db.insert(supplierBillingPayments).values(row).returning();
    return payment;
  }

  // Returns what a supplier invoice is owed, what its posted notes change of it and what was paid
  async findBalance(supplierBillingId: string): Promise<BillingBalance> {
    const [row] = await this.db
      .select({
        totalAmount: supplierBilling.totalAmount,
        creditedAmount: notesAmountSql(SupplierBillingDocumentTypeValues.CREDIT_NOTE),
        debitedAmount: notesAmountSql(SupplierBillingDocumentTypeValues.DEBIT_NOTE),
        paidAmount: sql<bigint>`coalesce((${qb
          .select({ total: sql`sum(${supplierBillingPayments.amount})` })
          .from(supplierBillingPayments)
          .where(eq(supplierBillingPayments.supplierBillingId, supplierBilling.id))}), 0)`.mapWith(BigInt),
      })
      .from(supplierBilling)
      .where(eq(supplierBilling.id, supplierBillingId));
    return row;
  }

  // Moves the rest of the transaction into another legal entity's workspace, all its sites in reach; transaction-local,
  // so it ends with the commit
  async enterLegalEntity(legalEntityId: string): Promise<void> {
    await this.db.execute(
      sql`select set_config('app.le_id', ${legalEntityId}, true), set_config('app.le_site_ids', '', true)`,
    );
  }

  // Returns the payments made against a supplier invoice, oldest first
  findByBilling(supplierBillingId: string): Promise<SupplierBillingPayment[]> {
    return this.findAllWithSelect<SupplierBillingPayment>({
      where: eq(supplierBillingPayments.supplierBillingId, supplierBillingId),
      orderBy: [asc(supplierBillingPayments.paymentDate), asc(supplierBillingPayments.createdAt)],
    });
  }
}
