import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { AllocatedTransferLine } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import {
  type OpenTransferDraftKey,
  StockTransfersDomainRepository,
} from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferItemsDomainService } from '@domain/stock-transfers/services/stock-transfer-items.service';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { type StockTransfer, StockTransferStatusValues, transfersStock } from '@/db/schema';

export interface TransferSite {
  siteId: string;
  legalEntityId: string;
}

export interface TransferDraftRef {
  id: string;
  transferNumber: string;
  siteId: string;
  supplierId: string;
  purchasingGroupId: string;
  isNew: boolean;
}

export interface TransferDraftPlan {
  siteId: string;
  supplierId: string;
  supplyingSiteId: string;
  purchasingGroupId: string;
  draft: Pick<StockTransfer, 'id' | 'transferNumber'> | null;
  allocationIds: string[];
}

export interface TransferLinesChange {
  transferIds: string[];
  deletedTransferNumbers: string[];
}

interface OpenAllocation {
  allocation: OrderingAllocationRow;
  primaryUomQty: Decimal;
}

interface TransferDraftGroup {
  key: OpenTransferDraftKey & { purchasingGroupId: string };
  allocations: OpenAllocation[];
}

@Injectable()
export class StockTransferOrderingService {
  private readonly logger = new Logger(StockTransferOrderingService.name);

  constructor(
    private readonly transfersService: StockTransfersDomainService,
    private readonly transfersRepository: StockTransfersDomainRepository,
    private readonly transferItemsService: StockTransferItemsDomainService,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
  ) {}

  // Puts what each allocation to an internal supplier still has to have put on a transfer onto the draft transfer of its
  // item's site from that supplier for its item's purchasing group, one supplier and group at a time in a fixed order:
  // under a lock on that draft it joins the draft or creates one (in the purchases' purchasing organization, from the
  // supplier's site and its legal entity), each allocation a line of its item and unit at its quantity in the item's
  // stock unit, needed when its item is. In the caller's transaction; the allocations are all of the given site
  async addAllocations(allocations: OrderingAllocationRow[], site: TransferSite): Promise<TransferDraftRef[]> {
    const joined: TransferDraftRef[] = [];
    for (const group of this.groupForDrafts(allocations)) joined.push(await this.joinDraft(group, site));
    return joined;
  }

  // Cancels what is left to issue of the given lines on requested transfers, with a reason, settling each transfer left
  // with nothing open; lines already issued in full stay as they are. In the caller's transaction
  async cancelOpen(lines: AllocatedTransferLine[], reason: string, userId: string): Promise<string[]> {
    const requested = lines.filter(
      (line) =>
        line.status === StockTransferStatusValues.REQUESTED &&
        new Decimal(line.stockQty).minus(line.cancelledStockQty).minus(line.issuedQty).gt(0),
    );
    for (const line of requested) {
      await this.transferItemsService.cancelRemainder(
        await this.transferItemsService.findItemOrThrow(line.stockTransferId, line.id),
        reason,
      );
    }
    const transferIds = _.uniq(requested.map((line) => line.stockTransferId));
    for (const transferId of transferIds) await this.transfersService.settle(transferId, userId);
    return transferIds;
  }

  // Takes the given allocations' lines off every transfer they are open on: removed from drafts (a draft left empty is
  // deleted), what is left to issue cancelled on requested ones. In the caller's transaction
  async withdraw(allocationIds: string[], reason: string, userId: string): Promise<TransferLinesChange> {
    const lines = await this.transferItemsService.findAllocatedLines(allocationIds);
    const removed = await this.removeDraftLines(lines);
    const cancelled = await this.cancelOpen(lines, reason, userId);
    return {
      transferIds: _.uniq([...removed.transferIds, ...cancelled]),
      deletedTransferNumbers: removed.deletedTransferNumbers,
    };
  }

  // Plans which draft transfer each supplier and purchasing group of the allocations joins, or that a new one is made
  async planDrafts(allocations: OrderingAllocationRow[]): Promise<TransferDraftPlan[]> {
    return Promise.all(
      this.groupForDrafts(allocations).map(async (group) => {
        const draft = await this.transfersRepository.findOpenDraft(group.key);
        return {
          siteId: group.key.siteId,
          supplierId: group.key.supplierId,
          supplyingSiteId: this.supplyingSiteOf(group.allocations[0].allocation).siteId,
          purchasingGroupId: group.key.purchasingGroupId,
          draft: draft ? { id: draft.id, transferNumber: draft.transferNumber } : null,
          allocationIds: group.allocations.map(({ allocation }) => allocation.id),
        };
      }),
    );
  }

  // Loads the transfer lines raised for the given allocations, with their transfer's number and status
  findAllocatedLines(allocationIds: string[]): Promise<AllocatedTransferLine[]> {
    return this.transferItemsService.findAllocatedLines(allocationIds);
  }

  // Whether an allocation's supplier supplies by stock transfer rather than on purchase orders
  transfersStock(purchaseType: OrderingAllocationRow['purchaseType']): boolean {
    return purchaseType !== null && transfersStock(purchaseType);
  }

  // Whether a line still has quantity open on a transfer past its draft: requested and not cancelled or settled in full
  isPastDraft(line: AllocatedTransferLine): boolean {
    return (
      line.status !== StockTransferStatusValues.DRAFT &&
      line.status !== StockTransferStatusValues.CANCELLED &&
      new Decimal(line.stockQty).gt(line.cancelledStockQty)
    );
  }

  // Takes the given lines off their draft transfers, so their allocations are ready to put on a transfer again: a draft
  // left without lines is deleted. In the caller's transaction; returns the transfers it changed and the drafts it deleted
  async removeDraftLines(lines: AllocatedTransferLine[]): Promise<TransferLinesChange> {
    const drafted = lines.filter((line) => line.status === StockTransferStatusValues.DRAFT);
    await this.transferItemsService.deleteMany(drafted.map((line) => line.id));
    const transferIds = _.uniq(drafted.map((line) => line.stockTransferId));
    const deletedTransferNumbers: string[] = [];
    for (const transferId of transferIds) {
      const deleted = await this.transfersService.deleteIfEmptyDraft(transferId);
      if (deleted !== null) deletedTransferNumbers.push(deleted);
    }
    return { transferIds, deletedTransferNumbers };
  }

  // Joins one supplier and purchasing group's allocations onto the site's draft transfer from it under a lock, creating
  // the draft when there is none, and returns it
  private async joinDraft(group: TransferDraftGroup, site: TransferSite): Promise<TransferDraftRef> {
    await this.transfersRepository.lockOpenDraft(group.key);
    const existing = await this.transfersRepository.findOpenDraftForUpdate(group.key);
    const [{ allocation: first }] = group.allocations;
    const supplying = this.supplyingSiteOf(first);
    const transfer =
      existing ??
      (await this.transfersService.create({
        siteId: group.key.siteId,
        legalEntityId: site.legalEntityId,
        supplierId: group.key.supplierId,
        supplyingSiteId: supplying.siteId,
        supplyingLegalEntityId: supplying.legalEntityId,
        purchasingOrganizationId: first.purchasingOrganizationId,
        purchasingGroupId: group.key.purchasingGroupId,
      }));
    await this.transferItemsService.addForAllocations(
      transfer.id,
      group.allocations.map(({ allocation, primaryUomQty }) => ({
        purchaseItemAllocationId: allocation.id,
        inventoryItemId: allocation.inventoryItemId,
        uomId: allocation.uomId,
        unitQty: this.uomQtyOf(allocation, primaryUomQty),
        stockQty: primaryUomQty.toNumber(),
        neededBy: allocation.neededBy,
      })),
    );
    this.logger.log(
      `${existing ? 'Joined' : 'Created'} draft transfer ${transfer.transferNumber} with ${group.allocations.length} allocations`,
    );
    return {
      id: transfer.id,
      transferNumber: transfer.transferNumber,
      siteId: group.key.siteId,
      supplierId: group.key.supplierId,
      purchasingGroupId: group.key.purchasingGroupId,
      isNew: !existing,
    };
  }

  // Groups the allocations with quantity still to put on a transfer by their item's site, supplier and purchasing group —
  // one draft transfer each — in a fixed order so concurrent requests lock their drafts the same way round
  private groupForDrafts(allocations: OrderingAllocationRow[]): TransferDraftGroup[] {
    const open = allocations.flatMap((allocation): OpenAllocation[] => {
      const primaryUomQty = this.allocationsService.openToOrder(allocation);
      return primaryUomQty.gt(0) ? [{ allocation, primaryUomQty }] : [];
    });
    const byKey = _.groupBy(
      open,
      ({ allocation }) => `${allocation.siteId}|${allocation.supplierId}|${allocation.purchasingGroupId}`,
    );
    return _.sortBy(Object.keys(byKey)).map((key) => {
      const [{ allocation }] = byKey[key];
      return {
        key: {
          siteId: allocation.siteId,
          supplierId: allocation.supplierId,
          purchasingGroupId: allocation.purchasingGroupId,
        },
        allocations: byKey[key],
      };
    });
  }

  // Returns the site an internal supplier's allocation is supplied from and its legal entity; an allocation reaching
  // here to an outside supplier is a bug in the caller's split
  private supplyingSiteOf(allocation: OrderingAllocationRow): { siteId: string; legalEntityId: string } {
    if (allocation.supplyingSiteId === null || allocation.supplyingLegalEntityId === null) {
      throw new InternalServerErrorException(`Allocation ${allocation.id} is not to an internal supplier.`);
    }
    return { siteId: allocation.supplyingSiteId, legalEntityId: allocation.supplyingLegalEntityId };
  }

  // Converts a primary quantity of an allocation to its unit at the allocation's own ratio
  private uomQtyOf(
    allocation: Pick<OrderingAllocationRow, 'uomQty' | 'primaryUomQty'>,
    primaryUomQty: Decimal,
  ): number {
    return primaryUomQty
      .times(allocation.uomQty)
      .dividedBy(allocation.primaryUomQty)
      .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
      .toNumber();
  }
}
