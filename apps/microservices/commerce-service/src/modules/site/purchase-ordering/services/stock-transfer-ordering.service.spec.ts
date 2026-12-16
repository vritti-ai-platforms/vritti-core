import 'reflect-metadata';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { AllocatedTransferLine } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import type { StockTransfersDomainRepository } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import type { StockTransferItemsDomainService } from '@domain/stock-transfers/services/stock-transfer-items.service';
import type { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { Logger } from '@nestjs/common';
import { StockTransferOrderingService } from './stock-transfer-ordering.service';

beforeAll(() => Logger.overrideLogger(false));

// Desi Taakat: the Manufacturing plant (site-1) buys from the Kompally Warehouse (site-9), both in LE A
const allocation = (id: string, overrides: Partial<OrderingAllocationRow> = {}): OrderingAllocationRow =>
  ({
    id,
    purchaseItemId: `pi-${id}`,
    purchasingOrganizationId: 'po-org-1',
    siteId: 'site-1',
    purchasingGroupId: 'pg-raw',
    supplierId: 'sup-wh',
    supplyingSiteId: 'site-9',
    supplyingLegalEntityId: 'le-a',
    purchaseType: 'STOCK_TRANSFER',
    inventoryItemId: `inv-${id}`,
    uomId: 'uom-bag',
    uomQty: 2,
    primaryUomQty: 50,
    scheduledPrimaryQty: 0,
    neededBy: '2026-12-20',
    ...overrides,
  }) as OrderingAllocationRow;

const line = (overrides: Partial<AllocatedTransferLine> = {}): AllocatedTransferLine => ({
  id: 'sti-1',
  stockTransferId: 'st-1',
  purchaseItemAllocationId: 'alloc-1',
  stockQty: 50,
  cancelledStockQty: 0,
  transferNumber: 'ST-202612-0001',
  status: 'DRAFT',
  issuedQty: 0,
  ...overrides,
});

function setup({ existingDraft }: { existingDraft?: { id: string; transferNumber: string } } = {}) {
  const transfersRepository = {
    lockOpenDraft: jest.fn(),
    findOpenDraftForUpdate: jest.fn().mockResolvedValue(existingDraft),
    findOpenDraft: jest.fn().mockResolvedValue(existingDraft),
  };
  const transfersService = {
    create: jest.fn().mockResolvedValue({ id: 'st-new', transferNumber: 'ST-202612-0002' }),
    deleteIfEmptyDraft: jest.fn().mockResolvedValue(null),
    settle: jest.fn(),
  };
  const transferItemsService = {
    addForAllocations: jest.fn().mockResolvedValue([]),
    findAllocatedLines: jest.fn().mockResolvedValue([]),
    deleteMany: jest.fn(),
    findItemOrThrow: jest.fn((transferId: string, itemId: string) => Promise.resolve({ id: itemId, transferId })),
    cancelRemainder: jest.fn(),
  };
  const allocationsService = { openToOrder: PurchaseItemAllocationsDomainService.prototype.openToOrder };
  const service = new StockTransferOrderingService(
    transfersService as unknown as StockTransfersDomainService,
    transfersRepository as unknown as StockTransfersDomainRepository,
    transferItemsService as unknown as StockTransferItemsDomainService,
    allocationsService as unknown as PurchaseItemAllocationsDomainService,
  );
  return { service, transfersRepository, transfersService, transferItemsService };
}

describe('StockTransferOrderingService.addAllocations', () => {
  it("joins the site's draft from the supplier for the purchasing group under its lock, a line per allocation", async () => {
    const { service, transfersRepository, transfersService, transferItemsService } = setup({
      existingDraft: { id: 'st-1', transferNumber: 'ST-202612-0001' },
    });

    const joined = await service.addAllocations(
      [allocation('alloc-1'), allocation('alloc-2', { primaryUomQty: 30, uomQty: 3, scheduledPrimaryQty: 10 })],
      { siteId: 'site-1', legalEntityId: 'le-a' },
    );

    const key = { siteId: 'site-1', supplierId: 'sup-wh', purchasingGroupId: 'pg-raw' };
    expect(transfersRepository.lockOpenDraft).toHaveBeenCalledWith(key);
    expect(transfersRepository.findOpenDraftForUpdate).toHaveBeenCalledWith(key);
    expect(transfersService.create).not.toHaveBeenCalled();
    // 50 kg as 2 bags; 20 kg still open of 30 kg = 3 units → 2 units
    expect(transferItemsService.addForAllocations).toHaveBeenCalledWith('st-1', [
      {
        purchaseItemAllocationId: 'alloc-1',
        inventoryItemId: 'inv-alloc-1',
        uomId: 'uom-bag',
        unitQty: 2,
        stockQty: 50,
        neededBy: '2026-12-20',
      },
      {
        purchaseItemAllocationId: 'alloc-2',
        inventoryItemId: 'inv-alloc-2',
        uomId: 'uom-bag',
        unitQty: 2,
        stockQty: 20,
        neededBy: '2026-12-20',
      },
    ]);
    expect(joined).toEqual([expect.objectContaining({ id: 'st-1', transferNumber: 'ST-202612-0001', isNew: false })]);
  });

  it("creates the draft from the supplier's site and legal entity in the purchasing org and group when none is open", async () => {
    const { service, transfersService } = setup();

    const joined = await service.addAllocations([allocation('alloc-1')], { siteId: 'site-1', legalEntityId: 'le-a' });

    expect(transfersService.create).toHaveBeenCalledWith({
      siteId: 'site-1',
      legalEntityId: 'le-a',
      supplierId: 'sup-wh',
      supplyingSiteId: 'site-9',
      supplyingLegalEntityId: 'le-a',
      purchasingOrganizationId: 'po-org-1',
      purchasingGroupId: 'pg-raw',
    });
    expect(joined).toEqual([expect.objectContaining({ id: 'st-new', isNew: true })]);
  });

  it('makes one draft per purchasing group and skips an allocation with nothing left to put on a transfer', async () => {
    const { service, transfersRepository, transferItemsService } = setup();

    await service.addAllocations(
      [
        allocation('alloc-1'),
        allocation('alloc-2', { purchasingGroupId: 'pg-pack' }),
        allocation('alloc-3', { scheduledPrimaryQty: 50 }),
      ],
      { siteId: 'site-1', legalEntityId: 'le-a' },
    );

    expect(transfersRepository.lockOpenDraft.mock.calls.map(([key]) => key.purchasingGroupId)).toEqual([
      'pg-pack',
      'pg-raw',
    ]);
    expect(transferItemsService.addForAllocations).toHaveBeenCalledTimes(2);
  });
});

describe('StockTransferOrderingService.removeDraftLines', () => {
  it('deletes only draft lines and names a draft left empty', async () => {
    const { service, transfersService, transferItemsService } = setup();
    transfersService.deleteIfEmptyDraft.mockResolvedValue('ST-202612-0001');

    const change = await service.removeDraftLines([
      line(),
      line({ id: 'sti-2', stockTransferId: 'st-2', status: 'REQUESTED' }),
    ]);

    expect(transferItemsService.deleteMany).toHaveBeenCalledWith(['sti-1']);
    expect(transfersService.deleteIfEmptyDraft).toHaveBeenCalledWith('st-1');
    expect(change).toEqual({ transferIds: ['st-1'], deletedTransferNumbers: ['ST-202612-0001'] });
  });
});

describe('StockTransferOrderingService.cancelOpen', () => {
  it('cancels what is left to issue on requested lines and settles their transfers', async () => {
    const { service, transfersService, transferItemsService } = setup();

    const changed = await service.cancelOpen(
      [
        line({ status: 'REQUESTED', issuedQty: 20 }),
        line({ id: 'sti-2', status: 'REQUESTED', issuedQty: 50 }),
        line({ id: 'sti-3', stockTransferId: 'st-3' }),
      ],
      'Purchase PUR-202612-0001 cancelled.',
      'user-1',
    );

    expect(transferItemsService.cancelRemainder).toHaveBeenCalledTimes(1);
    expect(transferItemsService.cancelRemainder).toHaveBeenCalledWith(
      { id: 'sti-1', transferId: 'st-1' },
      'Purchase PUR-202612-0001 cancelled.',
    );
    expect(transfersService.settle).toHaveBeenCalledWith('st-1', 'user-1');
    expect(changed).toEqual(['st-1']);
  });
});

describe('StockTransferOrderingService.isPastDraft', () => {
  it('counts requested and completed lines with quantity not cancelled', () => {
    const { service } = setup();
    expect(service.isPastDraft(line({ status: 'REQUESTED' }))).toBe(true);
    expect(service.isPastDraft(line({ status: 'COMPLETED' }))).toBe(true);
    expect(service.isPastDraft(line({ status: 'REQUESTED', cancelledStockQty: 50 }))).toBe(false);
    expect(service.isPastDraft(line({ status: 'DRAFT' }))).toBe(false);
    expect(service.isPastDraft(line({ status: 'CANCELLED' }))).toBe(false);
  });
});
