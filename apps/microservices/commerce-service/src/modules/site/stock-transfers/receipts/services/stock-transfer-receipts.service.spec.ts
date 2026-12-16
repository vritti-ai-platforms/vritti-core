import 'reflect-metadata';
import type { StockTransferIssueLineRow } from '@domain/stock-transfers/repositories/stock-transfer-issue-lines.repository';
import type { StockTransferItemRow } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { StockTransferReceiptsDomainService } from '@domain/stock-transfers/services/stock-transfer-receipts.service';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { Logger } from '@nestjs/common';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  CostSourceTypeValues,
  InventoryItemLedgerTypeValues,
  InventoryTrackingValues,
  StockTransferReceiptLineTypeValues,
  StockTransferStatusValues,
} from '@/db/schema';
import { StockTransferReceiptsService } from './stock-transfer-receipts.service';

beforeAll(() => Logger.overrideLogger(false));

const headers = {
  siteId: 'site-receive',
  legalEntityId: 'le-1',
  userId: 'user-1',
  siteTimezone: 'Asia/Kolkata',
} as NatsHeaders;

const transferRow = (overrides: Partial<StockTransferRow> = {}): StockTransferRow =>
  ({
    id: 'st-1',
    transferNumber: 'ST-202612-0001',
    status: StockTransferStatusValues.REQUESTED,
    siteId: 'site-receive',
    supplyingSiteId: 'site-supply',
    itemCount: 1,
    progress: { requestedQty: 100, issuedQty: 30, receivedQty: 0, writtenOffQty: 0, cancelledQty: 0 },
    ...overrides,
  }) as StockTransferRow;

const issueLine = (overrides: Partial<StockTransferIssueLineRow> = {}): StockTransferIssueLineRow =>
  ({
    id: 'line-1',
    issueNumber: 'STI-202612-0001',
    inventoryItemId: 'item-1',
    itemName: 'Paracetamol 500mg',
    itemSku: 'para-500',
    tracking: InventoryTrackingValues.LOT,
    stockUomSymbol: 'tab',
    stockUomAllowDecimal: false,
    lotId: 'lot-1',
    lotNumber: 'B1',
    expiryDate: '2027-06-30',
    issueId: 'iss-1',
    supplierId: 'sup-1',
    unitCost: 200n,
    unitPrice: null,
    stockQty: 30,
    settledQty: 0,
    transitQuantId: 'transit-1',
    ...overrides,
  }) as StockTransferIssueLineRow;

const itemRow = (overrides: Partial<StockTransferItemRow> = {}): StockTransferItemRow =>
  ({
    id: 'sti-1',
    stockQty: 100,
    cancelledStockQty: 0,
    issuedQty: 30,
    receivedQty: 0,
    writtenOffQty: 0,
    ...overrides,
  }) as StockTransferItemRow;

// The service over the real transfer, issue and receipt rules, with every write recorded and the reads stubbed; the
// items as settle reads them after the posting
function setup({
  transfer = transferRow(),
  inTransit = [issueLine()],
  itemsAfter = [itemRow({ receivedQty: 30 })],
  intercompanyBillingIds = [],
}: {
  transfer?: StockTransferRow;
  inTransit?: StockTransferIssueLineRow[];
  itemsAfter?: StockTransferItemRow[];
  intercompanyBillingIds?: string[];
} = {}) {
  const calls: string[] = [];
  const transfersRepository = {
    findDetail: jest.fn().mockResolvedValue(transfer),
    updateInStatus: jest.fn().mockResolvedValue(true),
  };
  const itemsRepository = { findAllOfTransfer: jest.fn().mockResolvedValue(itemsAfter) };
  const transfersService = new StockTransfersDomainService(transfersRepository as never, itemsRepository as never);
  const issuesService = new StockTransferIssuesDomainService(
    {
      lockTransfer: jest.fn().mockImplementation(async () => calls.push('lock')),
      findDetail: jest.fn().mockResolvedValue({ id: 'iss-1', salesInvoiceId: 'si-1' }),
      enterSite: jest.fn().mockImplementation(async (siteId: string) => calls.push(`enter:${siteId}`)),
    } as never,
    { findInTransit: jest.fn().mockResolvedValue(inTransit) } as never,
  );
  const receiptLinesRepository = { createMany: jest.fn().mockResolvedValue([]) };
  const receiptsService = new StockTransferReceiptsDomainService(
    {
      generateReceiptNumber: jest.fn().mockResolvedValue('STR-202612-0001'),
      create: jest.fn().mockImplementation(async (input) => ({ id: 'rcp-1', ...input })),
    } as never,
    receiptLinesRepository as never,
  );
  const quantsService = {
    adjustQuantScoped: jest.fn().mockImplementation(async (quantId: string, { delta }) => {
      calls.push(`adjust:${quantId}:${delta}`);
    }),
    createQuantScoped: jest.fn().mockImplementation(async (input) => {
      calls.push(`into:${input.locationId}:${input.quantity}`);
      return { quant: { id: 'q-stored' } };
    }),
  };
  const ledgerService = {
    createEntry: jest.fn().mockImplementation(async (entry) => calls.push(`ledger:${entry.type}:${entry.quantity}`)),
  };
  const locationsService = { assertStorageAtSite: jest.fn().mockResolvedValue(undefined) };
  const orderingService = { todayAt: jest.fn().mockReturnValue('2026-12-16') };
  const database = { runInTransaction: jest.fn().mockImplementation((work: () => unknown) => work()) };
  const supplierBillingService = { findIntercompanyIdsForIssues: jest.fn().mockResolvedValue(intercompanyBillingIds) };
  const supplierBillingHoldsService = { sync: jest.fn().mockResolvedValue(0) };
  const creditsService = {
    credit: jest.fn().mockImplementation(async () => {
      calls.push('credit');
      return { id: 'cn-1' };
    }),
  };
  const service = new StockTransferReceiptsService(
    database as never,
    transfersService,
    issuesService,
    receiptsService,
    quantsService as never,
    ledgerService as never,
    locationsService as never,
    orderingService as never,
    supplierBillingService as never,
    supplierBillingHoldsService as never,
    creditsService as never,
  );
  return {
    service,
    calls,
    transfersRepository,
    receiptLinesRepository,
    quantsService,
    locationsService,
    supplierBillingService,
    supplierBillingHoldsService,
    creditsService,
  };
}

const supplyingSite = {
  siteId: 'site-supply',
  legalEntityId: 'le-2',
  currencyCode: 'INR',
  countryCode: 'IN',
  fiscalYearStartMonth: 4,
  registrationId: 'reg-ts',
  address: { countryCode: 'IN', line1: '1 Main Rd', city: 'Hyderabad', region: 'Telangana', postalCode: '500001' },
};

describe('StockTransferReceiptsService.create', () => {
  it('moves stock from transit into a storage location at its issue cost, and completes the transfer', async () => {
    const { service, calls, quantsService, receiptLinesRepository, transfersRepository } = setup({
      transfer: transferRow({
        progress: { requestedQty: 30, issuedQty: 30, receivedQty: 0, writtenOffQty: 0, cancelledQty: 0 },
      }),
      itemsAfter: [itemRow({ stockQty: 30, receivedQty: 30 })],
    });
    const response = await service.create(
      { id: 'st-1', lines: [{ issueLineId: 'line-1', stockQty: 30, locationId: 'loc-store' }] },
      headers,
      'INR',
    );

    expect(response.data).toEqual({ id: 'rcp-1', receiptNumber: 'STR-202612-0001' });
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith({
      inventoryItemId: 'item-1',
      locationId: 'loc-store',
      tracking: InventoryTrackingValues.LOT,
      quantity: 30,
      unitCost: 200n,
      lotId: 'lot-1',
      supplierId: 'sup-1',
      costCurrency: 'INR',
      sourceType: CostSourceTypeValues.STOCK_TRANSFER,
      sourceId: 'rcp-1',
    });
    expect(receiptLinesRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        issueLineId: 'line-1',
        lineType: StockTransferReceiptLineTypeValues.RECEIVED,
        toLocationId: 'loc-store',
        quantId: 'q-stored',
        stockQty: 30,
      }),
    ]);
    expect(calls).toEqual([
      'lock',
      'adjust:transit-1:-30',
      'into:loc-store:30',
      `ledger:${InventoryItemLedgerTypeValues.TRANSFER_OUT}:-30`,
      `ledger:${InventoryItemLedgerTypeValues.TRANSFER_IN}:30`,
    ]);
    expect(transfersRepository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.REQUESTED],
      expect.objectContaining({ status: StockTransferStatusValues.COMPLETED }),
    );
  });

  it('receives part of what is in transit, leaving the transfer open', async () => {
    const { service, transfersRepository } = setup({ itemsAfter: [itemRow({ receivedQty: 10 })] });
    await service.create(
      { id: 'st-1', lines: [{ issueLineId: 'line-1', stockQty: 10, locationId: 'loc-store' }] },
      headers,
      'INR',
    );
    expect(transfersRepository.updateInStatus).not.toHaveBeenCalled();
  });

  it('refuses more than is in transit, counting earlier lines of the same batch (400)', async () => {
    const { service, quantsService } = setup({ inTransit: [issueLine({ stockQty: 30, settledQty: 10 })] });
    await expect(
      service.create(
        {
          id: 'st-1',
          lines: [
            { issueLineId: 'line-1', stockQty: 15, locationId: 'loc-a' },
            { issueLineId: 'line-1', stockQty: 6, locationId: 'loc-b' },
          ],
        },
        headers,
        'INR',
      ),
    ).rejects.toMatchObject({
      status: 400,
      response: { label: 'More Than in Transit', errors: [{ field: 'lines.1.stockQty' }] },
    });
    expect(quantsService.adjustQuantScoped).not.toHaveBeenCalled();
  });

  it('checks each location is a storage location of the site', async () => {
    const { service, locationsService } = setup();
    await service.create(
      { id: 'st-1', lines: [{ issueLineId: 'line-1', stockQty: 5, locationId: 'loc-store' }] },
      headers,
      'INR',
    );
    expect(locationsService.assertStorageAtSite).toHaveBeenCalledWith('loc-store', 'lines.0.locationId');
  });

  it('receives a transfer from another legal entity at its transfer price, and rechecks its invoices', async () => {
    const { service, quantsService, supplierBillingService, supplierBillingHoldsService } = setup({
      inTransit: [issueLine({ unitPrice: 220n })],
      intercompanyBillingIds: ['bill-1'],
    });
    await service.create(
      { id: 'st-1', lines: [{ issueLineId: 'line-1', stockQty: 30, locationId: 'loc-store' }] },
      headers,
      'INR',
    );
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith(expect.objectContaining({ unitCost: 220n }));
    expect(supplierBillingService.findIntercompanyIdsForIssues).toHaveBeenCalledWith(['iss-1']);
    expect(supplierBillingHoldsService.sync).toHaveBeenCalledWith('bill-1', 'INR');
  });

  it('leaves invoices alone for a transfer within the legal entity', async () => {
    const { service, supplierBillingService } = setup();
    await service.create(
      { id: 'st-1', lines: [{ issueLineId: 'line-1', stockQty: 30, locationId: 'loc-store' }] },
      headers,
      'INR',
    );
    expect(supplierBillingService.findIntercompanyIdsForIssues).not.toHaveBeenCalled();
  });

  it('refuses the supplying site (409)', async () => {
    const { service } = setup();
    await expect(
      service.create(
        { id: 'st-1', lines: [{ issueLineId: 'line-1', stockQty: 5, locationId: 'loc-store' }] },
        { ...headers, siteId: 'site-supply' } as NatsHeaders,
        'INR',
      ),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('StockTransferReceiptsService.writeOff', () => {
  it('takes stock out of transit as an adjustment with the reason, and completes the transfer once settled', async () => {
    const { service, calls, receiptLinesRepository, transfersRepository } = setup({
      itemsAfter: [itemRow({ stockQty: 30, receivedQty: 28, writtenOffQty: 2 })],
    });
    await service.writeOff(
      { id: 'st-1', reason: 'Damaged on the way', lines: [{ issueLineId: 'line-1', stockQty: 2 }], supplyingSite },
      headers,
      'INR',
    );

    expect(receiptLinesRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        lineType: StockTransferReceiptLineTypeValues.WRITTEN_OFF,
        stockQty: 2,
        reason: 'Damaged on the way',
      }),
    ]);
    expect(calls).toEqual(['lock', 'adjust:transit-1:-2', `ledger:${InventoryItemLedgerTypeValues.ADJUSTMENT}:-2`]);
    expect(transfersRepository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.REQUESTED],
      expect.objectContaining({ status: StockTransferStatusValues.COMPLETED }),
    );
  });
});

describe('StockTransferReceiptsService.writeOff between legal entities', () => {
  const intercompany = () =>
    setup({
      transfer: transferRow({ legalEntityId: 'le-1', supplyingLegalEntityId: 'le-2' }),
      inTransit: [issueLine({ unitPrice: 220n, stockTransferItemId: 'sti-1' })],
      itemsAfter: [itemRow({ stockQty: 30, receivedQty: 28, writtenOffQty: 2 })],
      intercompanyBillingIds: ['bill-1'],
    });
  const writeOff = (lossBorneBy?: 'SUPPLYING' | 'RECEIVING') => ({
    id: 'st-1',
    reason: 'Damaged on the way',
    lines: [{ issueLineId: 'line-1', stockQty: 2 }],
    supplyingSite,
    ...(lossBorneBy ? { lossBorneBy } : {}),
  });

  it('asks whose loss it is', async () => {
    const { service } = intercompany();
    await expect(service.writeOff(writeOff(), headers, 'INR')).rejects.toMatchObject({ status: 400 });
  });

  it("credits the supplying company's invoice at the transfer price when the loss is theirs, then returns to the site", async () => {
    const { service, calls, creditsService, receiptLinesRepository } = intercompany();
    await service.writeOff(writeOff('SUPPLYING'), headers, 'INR');

    expect(receiptLinesRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ lossBorneBy: 'SUPPLYING', stockQty: 2 }),
    ]);
    expect(creditsService.credit).toHaveBeenCalledWith(
      expect.objectContaining({
        salesInvoiceId: 'si-1',
        source: { type: 'STOCK_TRANSFER_RECEIPT', id: 'rcp-1' },
        creditDate: '2026-12-16',
        fiscalYearStartMonth: 4,
        items: [expect.objectContaining({ stockTransferItemId: 'sti-1', taxableValue: 440n })],
      }),
    );
    expect(calls.slice(-2)).toEqual(['credit', 'enter:site-receive']);
  });

  it('keeps the invoice as it stands when the loss is ours', async () => {
    const { service, creditsService, receiptLinesRepository } = intercompany();
    await service.writeOff(writeOff('RECEIVING'), headers, 'INR');
    expect(receiptLinesRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ lossBorneBy: 'RECEIVING' }),
    ]);
    expect(creditsService.credit).not.toHaveBeenCalled();
  });

  it('never asks within one company', async () => {
    const { service } = setup({ itemsAfter: [itemRow({ stockQty: 30, receivedQty: 28, writtenOffQty: 2 })] });
    await expect(service.writeOff(writeOff('SUPPLYING'), headers, 'INR')).rejects.toMatchObject({ status: 400 });
  });
});

describe('StockTransfersDomainService.settle', () => {
  it('cancels a requested transfer whose every item was cancelled before any was issued', async () => {
    const { transfersRepository } = setup();
    const service = new StockTransfersDomainService(
      transfersRepository as never,
      { findAllOfTransfer: jest.fn().mockResolvedValue([itemRow({ issuedQty: 0, cancelledStockQty: 100 })]) } as never,
    );
    await service.settle('st-1', 'user-1');
    expect(transfersRepository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.REQUESTED],
      expect.objectContaining({
        status: StockTransferStatusValues.CANCELLED,
        cancelReason: 'Every item was cancelled.',
      }),
    );
  });

  it('leaves a transfer open while something is left to issue', async () => {
    const { transfersRepository } = setup();
    const service = new StockTransfersDomainService(
      transfersRepository as never,
      { findAllOfTransfer: jest.fn().mockResolvedValue([itemRow({ issuedQty: 30, receivedQty: 30 })]) } as never,
    );
    await service.settle('st-1', 'user-1');
    expect(transfersRepository.updateInStatus).not.toHaveBeenCalled();
  });
});
