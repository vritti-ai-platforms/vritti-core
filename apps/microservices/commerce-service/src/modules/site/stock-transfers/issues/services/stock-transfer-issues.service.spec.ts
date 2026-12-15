import 'reflect-metadata';
import type { PickQuantRow } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { CreateStockTransferIssueDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import type { TransferSiteContextDto } from '@domain/stock-transfers/dto/request/transfer-site-context.dto';
import type { StockTransferItemRow } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  CostSourceTypeValues,
  InventoryItemLedgerTypeValues,
  InventoryTrackingValues,
  StockTransferDocumentTypeValues,
} from '@/db/schema';
import { reachesThreshold, StockTransferIssuesService, valueAtCostOf } from './stock-transfer-issues.service';

beforeAll(() => Logger.overrideLogger(false));

const INR = 'INR' as CurrencyCode;
const headers = {
  siteId: 'site-supply',
  legalEntityId: 'le-1',
  userId: 'user-1',
  siteTimezone: 'Asia/Kolkata',
} as NatsHeaders;

const context = (siteId: string): TransferSiteContextDto => ({
  siteId,
  legalEntityId: 'le-1',
  registrationId: null,
  address: { address: '1 Main Rd', city: 'Hyderabad', state: 'Telangana', pincode: '500001', country: null },
  stateJurisdictionId: null,
});

const transferRow = (overrides: Partial<StockTransferRow> = {}): StockTransferRow =>
  ({
    id: 'st-1',
    transferNumber: 'ST-202612-0001',
    siteId: 'site-receive',
    legalEntityId: 'le-1',
    supplyingSiteId: 'site-supply',
    supplyingRegistrationId: 'reg-1',
    receivingRegistrationId: 'reg-1',
    ...overrides,
  }) as StockTransferRow;

const item = (overrides: Partial<StockTransferItemRow> = {}): StockTransferItemRow =>
  ({
    id: 'sti-1',
    inventoryItemId: 'item-1',
    itemName: 'Paracetamol 500mg',
    itemSku: 'para-500',
    tracking: InventoryTrackingValues.LOT,
    stockUomId: 'uom-tab',
    stockUomSymbol: 'tab',
    stockUomAllowDecimal: false,
    stockQty: 100,
    cancelledStockQty: 0,
    issuedQty: 0,
    receivedQty: 0,
    writtenOffQty: 0,
    ...overrides,
  }) as StockTransferItemRow;

const quant = (overrides: Partial<PickQuantRow>): PickQuantRow => ({
  quantId: 'q-1',
  inventoryItemId: 'item-1',
  locationId: 'loc-a',
  locationName: 'Rack A',
  locationPath: 'rack_a',
  lotId: 'lot-1',
  lotNumber: 'B1',
  expiryDate: '2027-06-30',
  supplierId: 'sup-1',
  quantity: 50,
  reservedQuantity: 0,
  unitCost: 200n,
  createdAt: new Date('2026-01-01'),
  ...overrides,
});

const issueDto = (overrides: Partial<CreateStockTransferIssueDto> = {}): CreateStockTransferIssueDto => ({
  id: 'st-1',
  lines: [{ transferItemId: 'sti-1', picks: [{ quantId: 'q-1', stockQty: 30 }] }],
  supplyingSite: context('site-supply'),
  receivingSite: context('site-receive'),
  ...overrides,
});

// The service over the real issue rules, with every write recorded in order and the reads stubbed
function setup({
  transfer = transferRow(),
  items = [item()],
  quants = [quant({})],
  threshold = { threshold: 5_000_000n, currencyCode: 'INR' },
  invoiceTotal = 0n,
}: {
  transfer?: StockTransferRow;
  items?: StockTransferItemRow[];
  quants?: PickQuantRow[];
  threshold?: { threshold: bigint; currencyCode: string };
  invoiceTotal?: bigint;
} = {}) {
  const calls: string[] = [];
  const issuesRepository = {
    generateIssueNumber: jest.fn().mockResolvedValue('STI-202612-0001'),
    create: jest.fn().mockImplementation(async (input) => {
      calls.push('issue');
      return { id: 'iss-1', ...input };
    }),
    update: jest.fn().mockResolvedValue(undefined),
    findRegistrationJurisdictionId: jest.fn().mockResolvedValue('jur-ts'),
    lockTransfer: jest.fn().mockImplementation(async () => calls.push('lock')),
    enterSite: jest.fn().mockImplementation(async (siteId: string) => calls.push(`enter:${siteId}`)),
  };
  const linesRepository = {
    createMany: jest.fn().mockImplementation(async (lines) => {
      calls.push('lines');
      return lines;
    }),
  };
  const issuesService = new StockTransferIssuesDomainService(issuesRepository as never, linesRepository as never);
  const transfersService = {
    findDetailOrThrow: jest.fn().mockResolvedValue(transfer),
    blockersOf: jest.fn().mockReturnValue({ issue: null }),
    assertMay: jest.fn(),
  };
  const itemsService = { findAllOfTransfer: jest.fn().mockResolvedValue(items) };
  const quantsService = {
    adjustQuantScoped: jest.fn().mockImplementation(async (quantId: string) => calls.push(`out:${quantId}`)),
    createQuantScoped: jest.fn().mockImplementation(async (input) => {
      calls.push(`transit:${input.lotId}`);
      return { quant: { id: `transit-${input.lotId}` } };
    }),
  };
  const quantsRepository = { findPickQuants: jest.fn().mockResolvedValue(quants) };
  const ledgerService = {
    createEntry: jest.fn().mockImplementation(async (entry) => calls.push(`ledger:${entry.type}:${entry.quantity}`)),
  };
  const locationsService = { findOrCreateTransit: jest.fn().mockResolvedValue('loc-transit') };
  const eWayBillThresholdsService = { resolve: jest.fn().mockResolvedValue(threshold) };
  const salesInvoicesService = {
    createForTransferIssue: jest.fn().mockImplementation(async () => {
      calls.push('invoice');
      return { id: 'inv-1', invoiceNumber: 'ST/26-27/00001', subtotal: 0n, taxAmount: 0n, totalAmount: invoiceTotal };
    }),
  };
  const orderingService = { todayAt: jest.fn().mockReturnValue('2026-12-15') };
  const database = { runInTransaction: jest.fn().mockImplementation((work: () => unknown) => work()) };
  const service = new StockTransferIssuesService(
    database as never,
    transfersService as never,
    itemsService as never,
    issuesService,
    quantsService as never,
    quantsRepository as never,
    ledgerService as never,
    locationsService as never,
    eWayBillThresholdsService as never,
    salesInvoicesService as never,
    orderingService as never,
  );
  return {
    service,
    calls,
    issuesRepository,
    linesRepository,
    quantsService,
    quantsRepository,
    ledgerService,
    eWayBillThresholdsService,
    salesInvoicesService,
  };
}

describe('StockTransferIssuesService.create', () => {
  it('moves part of an item at cost from the supplying site into the receiving site’s transit location on a challan', async () => {
    const { service, calls, quantsService, linesRepository, salesInvoicesService } = setup();
    const response = await service.create(issueDto(), headers, INR);

    expect(response.data).toEqual({
      id: 'iss-1',
      issueNumber: 'STI-202612-0001',
      documentType: StockTransferDocumentTypeValues.DELIVERY_CHALLAN,
      salesInvoiceId: null,
      salesInvoiceNumber: null,
    });
    expect(quantsService.adjustQuantScoped).toHaveBeenCalledWith('q-1', {
      tracking: InventoryTrackingValues.LOT,
      delta: -30,
    });
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith({
      inventoryItemId: 'item-1',
      locationId: 'loc-transit',
      tracking: InventoryTrackingValues.LOT,
      quantity: 30,
      unitCost: 200n,
      lotId: 'lot-1',
      supplierId: 'sup-1',
      costCurrency: 'INR',
      sourceType: CostSourceTypeValues.STOCK_TRANSFER,
      sourceId: 'iss-1',
    });
    expect(linesRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        sourceQuantId: 'q-1',
        transitQuantId: 'transit-lot-1',
        locationId: 'loc-a',
        stockQty: 30,
        unitCost: 200n,
      }),
    ]);
    expect(salesInvoicesService.createForTransferIssue).not.toHaveBeenCalled();
    expect(calls).toEqual([
      'lock',
      'issue',
      'out:q-1',
      `ledger:${InventoryItemLedgerTypeValues.TRANSFER_OUT}:-30`,
      'enter:site-receive',
      'transit:lot-1',
      `ledger:${InventoryItemLedgerTypeValues.TRANSFER_IN}:30`,
      'enter:site-supply',
      'lines',
    ]);
  });

  it('values the issue at the picked quants’ unit costs', async () => {
    const { service, issuesRepository } = setup({
      quants: [quant({ quantId: 'q-1', unitCost: 200n }), quant({ quantId: 'q-2', lotId: 'lot-2', unitCost: 250n })],
    });
    await service.create(
      issueDto({
        lines: [
          {
            transferItemId: 'sti-1',
            picks: [
              { quantId: 'q-1', stockQty: 10 },
              { quantId: 'q-2', stockQty: 4 },
            ],
          },
        ],
      }),
      headers,
      INR,
    );
    expect(issuesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ value: 3000n }));
  });

  it('refuses more than a batch has free beyond what is reserved (400)', async () => {
    const { service, quantsService } = setup({ quants: [quant({ quantity: 50, reservedQuantity: 30 })] });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'More Than Available', errors: [{ field: 'lines.0.picks.0.stockQty' }] },
    });
    expect(quantsService.adjustQuantScoped).not.toHaveBeenCalled();
  });

  it('refuses more than is left to issue of the item (400)', async () => {
    const { service } = setup({ items: [item({ stockQty: 100, issuedQty: 80 })] });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'More Than Requested', errors: [{ field: 'lines.0.picks' }] },
    });
  });

  it('refuses a fraction of a whole-only stock unit (400)', async () => {
    const { service } = setup();
    const dto = issueDto({ lines: [{ transferItemId: 'sti-1', picks: [{ quantId: 'q-1', stockQty: 2.5 }] }] });
    await expect(service.create(dto, headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'Whole Units Only' },
    });
  });

  it('refuses stock that is not offered as free at the site, such as transit stock (400)', async () => {
    const { service } = setup({ quants: [] });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'Stock Not Available' },
    });
  });

  it('requires an e-way bill once a challan reaches the sending state’s threshold (400)', async () => {
    const { service, issuesRepository, eWayBillThresholdsService } = setup({
      threshold: { threshold: 6000n, currencyCode: 'INR' },
    });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'E-Way Bill Required', errors: [{ field: 'eWayBill.number' }] },
    });
    expect(eWayBillThresholdsService.resolve).toHaveBeenCalledWith('jur-ts');
    expect(issuesRepository.create).not.toHaveBeenCalled();
  });

  it('takes the e-way bill on the issue when one is given', async () => {
    const { service, issuesRepository } = setup({ threshold: { threshold: 6000n, currencyCode: 'INR' } });
    const eWayBill = { number: '341012345678', date: '2026-12-15', vehicleNumber: 'TS09EA1234' };
    await service.create(issueDto({ eWayBill }), headers, INR);
    expect(issuesRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        eWayBillNumber: '341012345678',
        eWayBillDate: '2026-12-15',
        vehicleNumber: 'TS09EA1234',
      }),
    );
  });

  it('raises a tax invoice in the stock unit at cost between two registrations, in the supplying site', async () => {
    const { service, calls, salesInvoicesService, issuesRepository } = setup({
      transfer: transferRow({ supplyingRegistrationId: 'reg-ts', receivingRegistrationId: 'reg-ka' }),
    });
    const response = await service.create(issueDto(), headers, INR);

    expect(salesInvoicesService.createForTransferIssue).toHaveBeenCalledWith(
      expect.objectContaining({
        siteId: 'site-supply',
        buyerSiteId: 'site-receive',
        sellerRegistrationId: 'reg-ts',
        buyerRegistrationId: 'reg-ka',
        sourceId: 'iss-1',
        invoiceDate: '2026-12-15',
        lines: [{ inventoryItemId: 'item-1', uomId: 'uom-tab', unitQty: '30', stockQty: '30', taxableValue: 6000n }],
        sellerAddress: { address: '1 Main Rd', city: 'Hyderabad', state: 'Telangana', pincode: '500001' },
        createdBy: 'user-1',
      }),
    );
    expect(calls.indexOf('invoice')).toBeGreaterThan(calls.lastIndexOf('enter:site-supply'));
    expect(issuesRepository.update).toHaveBeenCalledWith('iss-1', { salesInvoiceId: 'inv-1' });
    expect(response.data).toMatchObject({
      documentType: StockTransferDocumentTypeValues.TAX_INVOICE,
      salesInvoiceId: 'inv-1',
      salesInvoiceNumber: 'ST/26-27/00001',
    });
  });

  it('checks a tax invoice’s total, not its cost, against the threshold (400)', async () => {
    const { service } = setup({
      transfer: transferRow({ supplyingRegistrationId: 'reg-ts', receivingRegistrationId: 'reg-ka' }),
      threshold: { threshold: 7000n, currencyCode: 'INR' },
      invoiceTotal: 7080n,
    });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      response: { label: 'E-Way Bill Required' },
    });
  });

  it('refuses a tax invoice to a site without a registration (400)', async () => {
    const { service } = setup({
      transfer: transferRow({ supplyingRegistrationId: 'reg-ts', receivingRegistrationId: null }),
    });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'Tax Registration Needed' },
    });
  });

  it('refuses an issue dated after today at the site (400)', async () => {
    const { service } = setup();
    await expect(service.create(issueDto({ issueDate: '2026-12-16' }), headers, INR)).rejects.toMatchObject({
      response: { label: 'Future Issue Date' },
    });
  });
});

describe('StockTransferIssuesService.findPlan', () => {
  it('proposes what is left earliest expiry first, offering every batch with free stock', async () => {
    const { service, quantsRepository } = setup({
      items: [item({ stockQty: 100, issuedQty: 40 })],
      quants: [
        quant({ quantId: 'q-late', lotId: 'lot-late', expiryDate: '2027-12-31', quantity: 100 }),
        quant({ quantId: 'q-early', lotId: 'lot-early', expiryDate: '2027-01-31', quantity: 50, reservedQuantity: 10 }),
        quant({ quantId: 'q-held', lotId: 'lot-held', expiryDate: '2026-12-31', quantity: 5, reservedQuantity: 5 }),
      ],
    });
    const plan = await service.findPlan({ id: 'st-1', supplyingSite: context('site-supply') }, 'site-supply', INR);

    expect(quantsRepository.findPickQuants).toHaveBeenCalledWith(['item-1']);
    expect(plan.items[0].remainingStockQty).toBe(60);
    expect(plan.items[0].picks.map((pick) => [pick.quantId, pick.availableStockQty, pick.stockQty])).toEqual([
      ['q-early', 40, 40],
      ['q-late', 100, 20],
    ]);
    expect(plan.valueAtCost).toEqual({ currency: 'INR', value: '120.00' });
    expect(plan.documentType).toBe(StockTransferDocumentTypeValues.DELIVERY_CHALLAN);
    expect(plan.eWayBillRequiredAtCost).toBe(false);
  });
});

describe('valueAtCostOf', () => {
  it('rounds the exact value to whole minor units', () => {
    const value = valueAtCostOf([{ quant: quant({ unitCost: 333n }), quantity: new Decimal('0.5') }]);
    expect(value).toBe(167n);
  });
});

describe('reachesThreshold', () => {
  it('applies a threshold only in its own currency', () => {
    expect(reachesThreshold(5_000_000n, 'INR', { threshold: 5_000_000n, currencyCode: 'INR' })).toBe(true);
    expect(reachesThreshold(9_000_000n, 'OMR', { threshold: 5_000_000n, currencyCode: 'INR' })).toBe(false);
  });
});
