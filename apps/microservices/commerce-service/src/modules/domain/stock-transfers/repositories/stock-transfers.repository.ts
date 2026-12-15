import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, isNull, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type NewStockTransfer,
  type PurchaseType,
  parties,
  partyTaxRegistrations,
  type StockTransfer,
  type StockTransferStatus,
  StockTransferStatusValues,
  stockTransferItems,
  stockTransferNumberSeq,
  stockTransfers,
  supplierPoEnrollmentActive,
  supplierPoEnrollmentPurchasingBlocked,
  supplierPoEnrollments,
  suppliers,
  transferProgress,
} from '@/db/schema';

export type StockTransferProgressRow = {
  requestedQty: number;
  cancelledQty: number;
  issuedQty: number;
  receivedQty: number;
  writtenOffQty: number;
};

export type StockTransferRow = StockTransfer & {
  supplierName: string;
  supplierCode: string;
  supplyingRegistrationNumber: string | null;
  receivingRegistrationNumber: string | null;
  itemCount: number;
  progress: StockTransferProgressRow;
};

export type StockTransferTableRow = Pick<
  StockTransfer,
  | 'id'
  | 'transferNumber'
  | 'status'
  | 'supplierId'
  | 'supplyingSiteId'
  | 'siteId'
  | 'purchasingOrganizationId'
  | 'requestedAt'
  | 'createdAt'
> & { supplierName: string; itemCount: number; progress: StockTransferProgressRow };

export type TransferEnrollment = { purchaseType: PurchaseType; isActive: boolean; purchasingBlocked: boolean };

const supplyingRegistration = alias(partyTaxRegistrations, 'supplying_registration');
const receivingRegistration = alias(partyTaxRegistrations, 'receiving_registration');

@Injectable()
export class StockTransfersDomainRepository extends PrimaryBaseRepository<typeof stockTransfers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockTransfers, { sequence: stockTransferNumberSeq });
  }

  // Generates the next sequential transfer number for the current month
  async generateTransferNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `ST-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Loads a transfer with its supplier, registration numbers, item count and progress
  findDetail(id: string): Promise<StockTransferRow | undefined> {
    return this.findById<StockTransferRow>(id, {
      select: {
        ...getColumns(stockTransfers),
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        supplyingRegistrationNumber: supplyingRegistration.registrationNumber,
        receivingRegistrationNumber: receivingRegistration.registrationNumber,
        itemCount: this.itemCount(),
        progress: transferProgress(stockTransfers.id),
      },
      joins: [
        ...this.supplierJoins(),
        {
          table: supplyingRegistration,
          on: eq(supplyingRegistration.id, stockTransfers.supplyingRegistrationId),
        },
        {
          table: receivingRegistration,
          on: eq(receivingRegistration.id, stockTransfers.receivingRegistrationId),
        },
      ],
    });
  }

  // Returns one page of transfers with their supplier, item count and progress
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: StockTransferTableRow[]; count: number }> {
    return this.findAllAndCount<StockTransferTableRow>({
      select: {
        id: stockTransfers.id,
        transferNumber: stockTransfers.transferNumber,
        status: stockTransfers.status,
        supplierId: stockTransfers.supplierId,
        supplierName: parties.displayName,
        supplyingSiteId: stockTransfers.supplyingSiteId,
        siteId: stockTransfers.siteId,
        purchasingOrganizationId: stockTransfers.purchasingOrganizationId,
        itemCount: this.itemCount(),
        requestedAt: stockTransfers.requestedAt,
        createdAt: stockTransfers.createdAt,
        progress: transferProgress(stockTransfers.id),
      },
      joins: this.supplierJoins(),
      ...options,
    });
  }

  // Updates a transfer only while it is in one of the statuses, saying whether it was
  async updateInStatus(id: string, statuses: StockTransferStatus[], data: Partial<NewStockTransfer>): Promise<boolean> {
    const { count } = await this.updateMany(
      and(eq(stockTransfers.id, id), inArray(stockTransfers.status, statuses)) as SQL,
      data,
    );
    return count > 0;
  }

  // Returns the site's draft transfer from the supplier that no purchasing group raised, if any
  async findOpenDraft(siteId: string, supplierId: string): Promise<StockTransfer | undefined> {
    const [row] = await this.db
      .select()
      .from(stockTransfers)
      .where(
        and(
          eq(stockTransfers.siteId, siteId),
          eq(stockTransfers.supplierId, supplierId),
          isNull(stockTransfers.purchasingGroupId),
          eq(stockTransfers.status, StockTransferStatusValues.DRAFT),
        ),
      )
      .limit(1);
    return row;
  }

  // Returns how the supplier is enrolled in the purchasing organization, if it is
  async findEnrollment(supplierId: string, purchasingOrganizationId: string): Promise<TransferEnrollment | undefined> {
    const [row] = await this.db
      .select({
        purchaseType: supplierPoEnrollments.purchaseType,
        isActive: supplierPoEnrollmentActive,
        purchasingBlocked: supplierPoEnrollmentPurchasingBlocked,
      })
      .from(supplierPoEnrollments)
      .innerJoin(suppliers, eq(suppliers.id, supplierPoEnrollments.supplierId))
      .where(
        and(
          eq(supplierPoEnrollments.supplierId, supplierId),
          eq(supplierPoEnrollments.purchasingOrganizationId, purchasingOrganizationId),
        ),
      )
      .limit(1);
    return row;
  }

  // Counts a transfer's items
  private itemCount() {
    return this.db.$count(stockTransferItems, eq(stockTransferItems.stockTransferId, stockTransfers.id));
  }

  // Joins a transfer's supplier and its party, which names it
  private supplierJoins() {
    return [
      { table: suppliers, on: eq(suppliers.id, stockTransfers.supplierId), type: 'inner' as const },
      { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' as const },
    ];
  }
}
