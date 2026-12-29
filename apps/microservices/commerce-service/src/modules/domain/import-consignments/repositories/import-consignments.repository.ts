import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, exists, getColumns, isNotNull, ne, notExists, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  CustomsDeclarationStatusValues,
  customsDeclarations,
  type ImportConsignment,
  importConsignmentCosts,
  importConsignmentLines,
  importConsignmentNumberSeq,
  importConsignments,
  importLandedCosts,
  inboundDeliveries,
  inboundDeliveryLines,
  parties,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
  suppliers,
} from '@/db/schema';

export type ImportConsignmentCounts = { lineCount: number; costCount: number; declarationCount: number };

export type ImportConsignmentRow = ImportConsignment &
  ImportConsignmentCounts & {
    deliveryNumbers: string[];
    supplierNames: string[];
    // The number of the declaration customs assessed it by, once posted
    declarationNumber: string | null;
    hasReceivedGoods: boolean;
    canDelete: boolean;
  };

@Injectable()
export class ImportConsignmentsDomainRepository extends PrimaryBaseRepository<typeof importConsignments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importConsignments, { sequence: importConsignmentNumberSeq });
  }

  // Generates the next sequential consignment number for the current month
  async generateNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `IMP-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Loads a consignment with its suppliers, deliveries, declaration and what may still happen to it
  findDetail(id: string): Promise<ImportConsignmentRow | undefined> {
    return this.findById<ImportConsignmentRow>(id, { select: this.selection() });
  }

  // Returns one page of consignments with their suppliers, deliveries, declaration and what may still happen to them
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ImportConsignmentRow[]; count: number }> {
    return this.findAllAndCount<ImportConsignmentRow>({ select: this.selection(), ...options });
  }

  // Matches consignments carrying goods of a supplier
  carriesSupplier(supplierId: string): SQL {
    return exists(
      this.db
        .select({ id: importConsignmentLines.id })
        .from(importConsignmentLines)
        .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
        .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
        .where(
          and(
            eq(importConsignmentLines.consignmentId, importConsignments.id),
            eq(inboundDeliveries.supplierId, supplierId),
          ),
        ),
    );
  }

  // Counts the rows of each of a consignment's tabs
  findCounts(id: string): Promise<ImportConsignmentCounts | undefined> {
    return this.findById<ImportConsignmentCounts>(id, { select: this.counts() });
  }

  // Selects a consignment with what it carries and what may still happen to it; one no goods of which were received,
  // that customs never assessed and no invoice names is deleted
  private selection() {
    const deliveries = this.db
      .selectDistinct({ id: inboundDeliveries.id, number: inboundDeliveries.deliveryNumber, name: parties.displayName })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
      .innerJoin(suppliers, eq(suppliers.id, inboundDeliveries.supplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(eq(importConsignmentLines.consignmentId, importConsignments.id));
    const landed = this.db
      .select({ id: importLandedCosts.id })
      .from(importLandedCosts)
      .innerJoin(importConsignmentLines, eq(importConsignmentLines.id, importLandedCosts.consignmentLineId))
      .where(eq(importConsignmentLines.consignmentId, importConsignments.id));
    const assessed = and(
      eq(customsDeclarations.consignmentId, importConsignments.id),
      ne(customsDeclarations.status, CustomsDeclarationStatusValues.DRAFT),
    );
    const declared = this.db.select({ id: customsDeclarations.id }).from(customsDeclarations).where(assessed);
    const invoiced = this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .innerJoin(importConsignmentCosts, eq(importConsignmentCosts.id, supplierBillingLines.importConsignmentCostId))
      .where(
        and(
          eq(importConsignmentCosts.consignmentId, importConsignments.id),
          isNotNull(supplierBillingLines.importConsignmentCostId),
          ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
        ),
      );
    const declarationNumber = this.db
      .select({ number: customsDeclarations.declarationNumber })
      .from(customsDeclarations)
      .where(
        and(
          eq(customsDeclarations.consignmentId, importConsignments.id),
          eq(customsDeclarations.status, CustomsDeclarationStatusValues.POSTED),
        ),
      );
    return {
      ...getColumns(importConsignments),
      ...this.counts(),
      deliveryNumbers: sql<
        string[]
      >`coalesce((select array_agg(distinct d.delivery_number order by d.delivery_number) from (${deliveries}) d), '{}')`,
      supplierNames: sql<
        string[]
      >`coalesce((select array_agg(distinct d.display_name order by d.display_name) from (${deliveries}) d), '{}')`,
      declarationNumber: sql<string | null>`(${declarationNumber})`,
      hasReceivedGoods: sql<boolean>`${exists(landed)}`,
      canDelete: sql<boolean>`${and(notExists(landed), notExists(declared), notExists(invoiced))}`,
    };
  }

  // Counts the rows each of a consignment's tabs lists
  private counts() {
    return {
      lineCount: this.db.$count(
        importConsignmentLines,
        eq(importConsignmentLines.consignmentId, importConsignments.id),
      ),
      costCount: this.db.$count(
        importConsignmentCosts,
        eq(importConsignmentCosts.consignmentId, importConsignments.id),
      ),
      declarationCount: this.db.$count(
        customsDeclarations,
        eq(customsDeclarations.consignmentId, importConsignments.id),
      ),
    };
  }
}
