import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, inArray, ne, type SQL } from '@vritti/api-sdk/drizzle-orm';
import {
  billsDeliveryCost,
  CostCategoryValues,
  type CustomsDeclaration,
  type CustomsDeclarationCharge,
  type CustomsDeclarationLine,
  customsDeclarationCharges,
  customsDeclarationLines,
  customsDeclarations,
  importConsignmentLines,
  importConsignments,
  inboundDeliveryLines,
  inventoryItems,
  type NewCustomsDeclarationCharge,
  type NewCustomsDeclarationLine,
  parties,
  purchaseOrderItems,
  suppliers,
} from '@/db/schema';

export type CustomsDeclarationRow = CustomsDeclaration & { agentSupplierName: string | null };

export type CustomsDeclarationLineRow = CustomsDeclarationLine & { inventoryItemName: string };

export type DeclaredLine = CustomsDeclarationLine & { charges: CustomsDeclarationCharge[] };

export type NewDeclaredLine = Omit<NewCustomsDeclarationLine, 'declarationId'> & {
  charges: Omit<NewCustomsDeclarationCharge, 'declarationLineId'>[];
};

@Injectable()
export class CustomsDeclarationsDomainRepository extends PrimaryBaseRepository<typeof customsDeclarations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, customsDeclarations);
  }

  // Sets a declaration's lines with their charges: the given ones and no other
  async replaceLines(declarationId: string, lines: NewDeclaredLine[]): Promise<void> {
    await this.db.delete(customsDeclarationLines).where(eq(customsDeclarationLines.declarationId, declarationId));
    if (lines.length === 0) return;
    const created = await this.db
      .insert(customsDeclarationLines)
      .values(lines.map(({ charges, ...line }) => ({ ...line, declarationId })))
      .returning({ id: customsDeclarationLines.id, consignmentLineId: customsDeclarationLines.consignmentLineId });
    const idByConsignmentLine = new Map(created.map((line) => [line.consignmentLineId, line.id]));
    const charges = lines.flatMap((line) =>
      line.charges.map((charge) => ({
        ...charge,
        declarationLineId: idByConsignmentLine.get(line.consignmentLineId) as string,
      })),
    );
    if (charges.length > 0) await this.db.insert(customsDeclarationCharges).values(charges);
  }

  // Deletes a declaration's lines of the given consignment lines
  async deleteLines(declarationId: string, consignmentLineIds: string[]): Promise<void> {
    if (consignmentLineIds.length === 0) return;
    await this.db
      .delete(customsDeclarationLines)
      .where(
        and(
          eq(customsDeclarationLines.declarationId, declarationId),
          inArray(customsDeclarationLines.consignmentLineId, consignmentLineIds),
        ),
      );
  }

  // Sets the customs value of a declaration's line
  async updateLine(id: string, values: Pick<CustomsDeclarationLine, 'customsValue' | 'isValueChanged'>): Promise<void> {
    await this.db.update(customsDeclarationLines).set(values).where(eq(customsDeclarationLines.id, id));
  }

  // Sets what customs assessed for a charge
  async updateCharge(
    id: string,
    values: Pick<CustomsDeclarationCharge, 'assessedAmount' | 'isAmountChanged'>,
  ): Promise<void> {
    await this.db.update(customsDeclarationCharges).set(values).where(eq(customsDeclarationCharges.id, id));
  }

  // Returns a consignment's declarations, the latest first
  findByConsignment(consignmentId: string): Promise<CustomsDeclarationRow[]> {
    return this.db
      .select({ ...getColumns(customsDeclarations), agentSupplierName: parties.displayName })
      .from(customsDeclarations)
      .leftJoin(suppliers, eq(suppliers.id, customsDeclarations.agentSupplierId))
      .leftJoin(parties, eq(parties.id, suppliers.partyId))
      .where(eq(customsDeclarations.consignmentId, consignmentId))
      .orderBy(desc(customsDeclarations.createdAt), desc(customsDeclarations.id));
  }

  // Returns the lines of declarations with their items
  findLineRows(declarationIds: string[]): Promise<CustomsDeclarationLineRow[]> {
    if (declarationIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({ ...getColumns(customsDeclarationLines), inventoryItemName: inventoryItems.name })
      .from(customsDeclarationLines)
      .innerJoin(importConsignmentLines, eq(importConsignmentLines.id, customsDeclarationLines.consignmentLineId))
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, inboundDeliveryLines.purchaseOrderItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .where(inArray(customsDeclarationLines.declarationId, declarationIds))
      .orderBy(inventoryItems.name, customsDeclarationLines.id);
  }

  // Returns the charges of declaration lines in the order they are worked out
  findCharges(declarationLineIds: string[]): Promise<CustomsDeclarationCharge[]> {
    if (declarationLineIds.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(customsDeclarationCharges)
      .where(inArray(customsDeclarationCharges.declarationLineId, declarationLineIds))
      .orderBy(asc(customsDeclarationCharges.sequence), asc(customsDeclarationCharges.id));
  }

  // Returns a declaration's lines with their charges
  async findDeclaredLines(declarationId: string): Promise<DeclaredLine[]> {
    const lines = await this.db
      .select()
      .from(customsDeclarationLines)
      .where(eq(customsDeclarationLines.declarationId, declarationId))
      .orderBy(asc(customsDeclarationLines.id));
    const charges = await this.findCharges(lines.map((line) => line.id));
    return lines.map((line) => ({
      ...line,
      charges: charges.filter((charge) => charge.declarationLineId === line.id),
    }));
  }

  // Loads a declaration only when it is on the consignment
  findOnConsignment(consignmentId: string, id: string): Promise<CustomsDeclaration | undefined> {
    return this.findById(id, { where: eq(customsDeclarations.consignmentId, consignmentId) as SQL });
  }

  // Returns the number of the consignment another declaration with the number is on
  async findConsignmentDeclaring(declarationNumber: string, exceptConsignmentId: string): Promise<string | undefined> {
    const [taken] = await this.db
      .select({ consignmentNumber: importConsignments.consignmentNumber })
      .from(customsDeclarations)
      .innerJoin(importConsignments, eq(importConsignments.id, customsDeclarations.consignmentId))
      .where(
        and(
          eq(customsDeclarations.declarationNumber, declarationNumber),
          ne(customsDeclarations.consignmentId, exceptConsignmentId),
        ),
      )
      .limit(1);
    return taken?.consignmentNumber;
  }

  // Whether a supplier is an active customs agent
  async isCustomsAgent(supplierId: string): Promise<boolean> {
    const condition = and(eq(suppliers.id, supplierId), billsDeliveryCost(CostCategoryValues.CUSTOMS));
    return (await this.db.$count(suppliers, condition)) > 0;
  }
}
