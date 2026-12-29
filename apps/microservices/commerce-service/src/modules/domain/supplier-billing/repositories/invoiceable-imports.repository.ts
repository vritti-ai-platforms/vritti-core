import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, ne, notExists, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type BilledCostCategory,
  CustomsDeclarationStatusValues,
  customsDeclarationCharges,
  customsDeclarationLines,
  customsDeclarations,
  importConsignmentCosts,
  importConsignments,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
} from '@/db/schema';

const invoiceLines = alias(supplierBillingLines, 'import_invoice_lines');
const invoices = alias(supplierBilling, 'import_invoices');
const reimbursed = alias(customsDeclarations, 'reimbursed_declarations');

// A cost of an import consignment as an invoice settling it reads it
export type InvoiceableImportCostRow = {
  id: string;
  consignmentId: string;
  consignmentNumber: string;
  siteId: string;
  payeeSupplierId: string;
  category: BilledCostCategory;
  description: string | null;
  amount: bigint;
  currencyCode: string;
};

// A posted customs declaration the agent paid, with what customs charged and live invoices already ask back
export type ReimbursableDutyRow = {
  id: string;
  declarationNumber: string;
  consignmentId: string;
  consignmentNumber: string;
  siteId: string;
  agentSupplierId: string | null;
  currencyCode: string;
  assessed: string;
  claimed: string;
};

export interface InvoiceableImportFilter {
  supplierId: string;
  siteId: string | null;
}

@Injectable()
export class InvoiceableImportsRepository extends PrimaryBaseRepository<typeof importConsignmentCosts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importConsignmentCosts);
  }

  // Returns the costs of import consignments a supplier bills that no live invoice settles
  findCosts(filter: InvoiceableImportFilter): Promise<InvoiceableImportCostRow[]> {
    return this.costs()
      .where(
        and(
          eq(importConsignmentCosts.payeeSupplierId, filter.supplierId),
          filter.siteId ? eq(importConsignments.siteId, filter.siteId) : undefined,
          notExists(this.liveLines(eq(invoiceLines.importConsignmentCostId, importConsignmentCosts.id))),
        ),
      )
      .orderBy(importConsignments.consignmentNumber, importConsignmentCosts.id);
  }

  // Returns a cost of an import consignment
  async findCost(id: string): Promise<InvoiceableImportCostRow | undefined> {
    const [cost] = await this.costs().where(eq(importConsignmentCosts.id, id)).limit(1);
    return cost;
  }

  // Whether a live invoice line other than the given one settles a cost
  async isSettled(consignmentCostId: string, exceptLineId?: string): Promise<boolean> {
    const lines = await this.liveLines(
      and(
        eq(invoiceLines.importConsignmentCostId, consignmentCostId),
        exceptLineId ? ne(invoiceLines.id, exceptLineId) : undefined,
      ),
    ).limit(1);
    return lines.length > 0;
  }

  // Returns the posted customs declarations a customs agent paid, with what it may still ask back
  findDuties(filter: InvoiceableImportFilter): Promise<ReimbursableDutyRow[]> {
    return this.duties()
      .where(
        and(
          eq(customsDeclarations.agentSupplierId, filter.supplierId),
          eq(customsDeclarations.status, CustomsDeclarationStatusValues.POSTED),
          filter.siteId ? eq(importConsignments.siteId, filter.siteId) : undefined,
        ),
      )
      .orderBy(importConsignments.consignmentNumber);
  }

  // Returns the declaration customs assessed the consignment of the given declaration by, with what live invoice lines
  // other than the given one ask back
  async findDutyOf(declarationId: string, exceptLineId?: string): Promise<ReimbursableDutyRow | undefined> {
    const consignment = this.db
      .select({ id: reimbursed.consignmentId })
      .from(reimbursed)
      .where(eq(reimbursed.id, declarationId));
    const [duty] = await this.duties(exceptLineId)
      .where(
        and(
          eq(customsDeclarations.consignmentId, sql`(${consignment})`),
          eq(customsDeclarations.status, CustomsDeclarationStatusValues.POSTED),
        ),
      )
      .limit(1);
    return duty;
  }

  // Selects costs of import consignments with the consignment each is on
  private costs() {
    return this.db
      .select({
        id: importConsignmentCosts.id,
        consignmentId: importConsignments.id,
        consignmentNumber: importConsignments.consignmentNumber,
        siteId: importConsignments.siteId,
        payeeSupplierId: importConsignmentCosts.payeeSupplierId,
        category: importConsignmentCosts.category,
        description: importConsignmentCosts.description,
        amount: importConsignmentCosts.amount,
        currencyCode: importConsignmentCosts.currencyCode,
      })
      .from(importConsignmentCosts)
      .innerJoin(importConsignments, eq(importConsignments.id, importConsignmentCosts.consignmentId))
      .$dynamic();
  }

  // Selects declarations with what customs charged on them and what live invoice lines ask back on their consignment
  private duties(exceptLineId?: string) {
    const assessed = this.db
      .select({ total: sql`coalesce(sum(${customsDeclarationCharges.assessedAmount}), 0)` })
      .from(customsDeclarationCharges)
      .innerJoin(customsDeclarationLines, eq(customsDeclarationLines.id, customsDeclarationCharges.declarationLineId))
      .where(eq(customsDeclarationLines.declarationId, customsDeclarations.id));
    const claimed = this.db
      .select({ total: sql`coalesce(sum(${invoiceLines.unitPrice} - ${invoiceLines.discountAmount}), 0)` })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.supplierBillingId))
      .innerJoin(reimbursed, eq(reimbursed.id, invoiceLines.customsDeclarationId))
      .where(
        and(
          eq(reimbursed.consignmentId, customsDeclarations.consignmentId),
          ne(invoices.status, SupplierBillingStatusValues.CANCELLED),
          exceptLineId ? ne(invoiceLines.id, exceptLineId) : undefined,
        ),
      );
    return this.db
      .select({
        id: customsDeclarations.id,
        declarationNumber: customsDeclarations.declarationNumber,
        consignmentId: importConsignments.id,
        consignmentNumber: importConsignments.consignmentNumber,
        siteId: importConsignments.siteId,
        agentSupplierId: customsDeclarations.agentSupplierId,
        currencyCode: importConsignments.currencyCode,
        assessed: sql<string>`(${assessed})::text`,
        claimed: sql<string>`(${claimed})::text`,
      })
      .from(customsDeclarations)
      .innerJoin(importConsignments, eq(importConsignments.id, customsDeclarations.consignmentId))
      .$dynamic();
  }

  // Selects the invoice lines matching the condition on invoices that are not cancelled
  private liveLines(condition: SQL | undefined) {
    return this.db
      .select({ id: invoiceLines.id })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.supplierBillingId))
      .where(and(condition, ne(invoices.status, SupplierBillingStatusValues.CANCELLED)))
      .$dynamic();
  }
}
