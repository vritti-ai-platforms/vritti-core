import 'reflect-metadata';
import type { PickQuantRow } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { CreateStockTransferIssueDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import type { TransferSiteContextDto } from '@domain/stock-transfers/dto/request/transfer-site-context.dto';
import type { StockTransferIssueLineRow } from '@domain/stock-transfers/repositories/stock-transfer-issue-lines.repository';
import type { StockTransferIssueRow } from '@domain/stock-transfers/repositories/stock-transfer-issues.repository';
import type { StockTransferItemRow } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import type { TransportDocumentRequirement } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  CostSourceTypeValues,
  InventoryItemLedgerTypeValues,
  InventoryTrackingValues,
  StockTransferDocumentTypeValues,
} from '@/db/schema';
import {
  reachesThreshold,
  StockTransferIssuesService,
  transferUnitPrice,
  valueAtCostOf,
} from './stock-transfer-issues.service';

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
  currencyCode: 'INR',
  countryCode: 'IN',
  fiscalYearStartMonth: 4,
  registrationId: null,
  address: { countryCode: 'IN', line1: '1 Main Rd', city: 'Hyderabad', region: 'Telangana', postalCode: '500001' },
  stateJurisdictionId: null,
});

const transferRow = (overrides: Partial<StockTransferRow> = {}): StockTransferRow =>
  ({
    id: 'st-1',
    transferNumber: 'ST-202612-0001',
    siteId: 'site-receive',
    legalEntityId: 'le-1',
    supplierId: 'sup-internal',
    supplyingSiteId: 'site-supply',
    supplyingLegalEntityId: 'le-1',
    supplyingRegistrationId: 'reg-1',
    receivingRegistrationId: 'reg-1',
    transferMarkupPercent: null,
    paymentTermId: null,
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

const postedIssue = (overrides: Partial<StockTransferIssueRow> = {}): StockTransferIssueRow =>
  ({
    id: 'iss-1',
    issueNumber: 'STI-202612-0001',
    stockTransferId: 'st-1',
    siteId: 'site-supply',
    issueDate: '2026-12-14',
    currencyCode: 'INR',
    salesInvoiceId: 'si-1',
    reversedAt: null,
    ...overrides,
  }) as StockTransferIssueRow;

const postedLine = (overrides: Partial<StockTransferIssueLineRow> = {}): StockTransferIssueLineRow =>
  ({
    id: 'line-1',
    issueId: 'iss-1',
    stockTransferItemId: 'sti-1',
    inventoryItemId: 'item-1',
    itemName: 'Paracetamol 500mg',
    tracking: InventoryTrackingValues.LOT,
    sourceQuantId: 'q-1',
    transitQuantId: 'transit-1',
    stockQty: 30,
    unitCost: 200n,
    unitPrice: 220n,
    settledQty: 0,
    ...overrides,
  }) as StockTransferIssueLineRow;

// The service over the real issue rules, with every write recorded in order and the reads stubbed
function setup({
  transfer = transferRow(),
  items = [item()],
  quants = [quant({})],
  transportRule = { documentName: 'Transport permit', threshold: 5_000_000n, currencyCode: 'INR' },
  invoiceTotal = 0n,
  issueRow = postedIssue(),
  issueLines = [postedLine()],
}: {
  transfer?: StockTransferRow;
  items?: StockTransferItemRow[];
  quants?: PickQuantRow[];
  transportRule?: TransportDocumentRequirement | null;
  invoiceTotal?: bigint;
  issueRow?: StockTransferIssueRow;
  issueLines?: StockTransferIssueLineRow[];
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
    findDetail: jest.fn().mockResolvedValue(issueRow),
  };
  const linesRepository = {
    createMany: jest.fn().mockImplementation(async (lines) => {
      calls.push('lines');
      return lines;
    }),
    findOfIssue: jest.fn().mockResolvedValue(issueLines),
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
  const transportDocumentRulesService = { resolve: jest.fn().mockResolvedValue(transportRule) };
  const salesInvoicesService = {
    createForTransferIssue: jest.fn().mockImplementation(async () => {
      calls.push('invoice');
      return {
        id: 'inv-1',
        invoiceNumber: 'ST/26-27/00001',
        subtotal: 6600n,
        taxAmount: 330n,
        totalAmount: invoiceTotal,
        lines: [{ unitPrice: 220n, taxableValue: 6600n, taxAmount: 330n }],
      };
    }),
  };
  const paymentTermsService = { findByIdOrThrow: jest.fn().mockResolvedValue({ id: 'pt-30' }) };
  const paymentTermRulesService = { findFinalDueDate: jest.fn().mockResolvedValue('2027-01-14') };
  const supplierBillingService = {
    createIntercompany: jest.fn().mockImplementation(async () => {
      calls.push('billing');
      return { id: 'bill-1', documentNumber: 'ST/26-27/00001' };
    }),
  };
  const supplierBillingHoldsService = {
    sync: jest.fn().mockImplementation(async () => {
      calls.push('holds');
      return 1;
    }),
  };
  const orderingService = { todayAt: jest.fn().mockReturnValue('2026-12-15') };
  const creditsService = {
    credit: jest.fn().mockImplementation(async (request: { transfer: StockTransferRow }) => {
      calls.push('credit');
      calls.push(`enter:${request.transfer.siteId}`);
      return { id: 'cn-1' };
    }),
  };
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
    transportDocumentRulesService as never,
    salesInvoicesService as never,
    paymentTermsService as never,
    paymentTermRulesService as never,
    supplierBillingService as never,
    supplierBillingHoldsService as never,
    orderingService as never,
    creditsService as never,
  );
  return {
    service,
    calls,
    issuesRepository,
    linesRepository,
    quantsService,
    quantsRepository,
    ledgerService,
    transportDocumentRulesService,
    salesInvoicesService,
    supplierBillingService,
    supplierBillingHoldsService,
    paymentTermRulesService,
    creditsService,
  };
}

describe('StockTransferIssuesService.create', () => {
  it('moves part of an item at cost from the supplying site into the receiving site’s transit location on a delivery note', async () => {
    const { service, calls, quantsService, linesRepository, salesInvoicesService } = setup();
    const response = await service.create(issueDto(), headers, INR);

    expect(response.data).toEqual({
      id: 'iss-1',
      issueNumber: 'STI-202612-0001',
      documentType: StockTransferDocumentTypeValues.DELIVERY_NOTE,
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

  it('requires the transport document once a delivery note reaches the sending region’s threshold (400)', async () => {
    const { service, issuesRepository, transportDocumentRulesService } = setup({
      transportRule: { documentName: 'Transport permit', threshold: 6000n, currencyCode: 'INR' },
    });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      status: 400,
      response: { label: 'Transport permit Required', errors: [{ field: 'transportDocument.number' }] },
    });
    expect(transportDocumentRulesService.resolve).toHaveBeenCalledWith('IN', 'jur-ts');
    expect(issuesRepository.create).not.toHaveBeenCalled();
  });

  it('takes the transport document on the issue under the name the rule gives it', async () => {
    const { service, issuesRepository } = setup({
      transportRule: { documentName: 'Transport permit', threshold: 6000n, currencyCode: 'INR' },
    });
    const transportDocument = { number: '341012345678', date: '2026-12-15', vehicleNumber: 'TS09EA1234' };
    await service.create(issueDto({ transportDocument }), headers, INR);
    expect(issuesRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        transportDocumentName: 'Transport permit',
        transportDocumentNumber: '341012345678',
        transportDocumentDate: '2026-12-15',
        vehicleNumber: 'TS09EA1234',
      }),
    );
  });

  it('needs no transport document where no rule names one, and refuses one given there (400)', async () => {
    const { service, issuesRepository } = setup({ transportRule: null });
    await service.create(issueDto(), headers, INR);
    expect(issuesRepository.create).toHaveBeenCalledWith(
      expect.not.objectContaining({ transportDocumentNumber: expect.anything() }),
    );
    const transportDocument = { number: 'X-1', date: '2026-12-15' };
    await expect(service.create(issueDto({ transportDocument }), headers, INR)).rejects.toMatchObject({
      response: { label: 'No Transport Document Here' },
    });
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
        lines: [
          {
            stockTransferItemId: 'sti-1',
            inventoryItemId: 'item-1',
            uomId: 'uom-tab',
            unitQty: '30',
            stockQty: '30',
            taxableValue: 6000n,
          },
        ],
        sellerAddress: {
          countryCode: 'IN',
          line1: '1 Main Rd',
          city: 'Hyderabad',
          region: 'Telangana',
          postalCode: '500001',
        },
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
      transportRule: { documentName: 'Transport permit', threshold: 7000n, currencyCode: 'INR' },
      invoiceTotal: 7080n,
    });
    await expect(service.create(issueDto(), headers, INR)).rejects.toMatchObject({
      response: { label: 'Transport permit Required' },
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
    expect(plan.documentType).toBe(StockTransferDocumentTypeValues.DELIVERY_NOTE);
    expect(plan.transportDocument).toEqual({
      name: 'Transport permit',
      threshold: { currency: 'INR', value: '50000.00' },
      requiredAtCost: false,
    });
  });

  it('never offers the same stock to two lines of one item, the earlier line taking first', async () => {
    const { service } = setup({
      items: [item({ id: 'sti-1', stockQty: 60 }), item({ id: 'sti-2', stockQty: 50 })],
      quants: [
        quant({ quantId: 'q-late', lotId: 'lot-late', expiryDate: '2027-12-31', quantity: 100 }),
        quant({ quantId: 'q-early', lotId: 'lot-early', expiryDate: '2027-01-31', quantity: 50 }),
      ],
    });
    const plan = await service.findPlan({ id: 'st-1', supplyingSite: context('site-supply') }, 'site-supply', INR);

    expect(
      plan.items.map((line) => line.picks.map((pick) => [pick.quantId, pick.availableStockQty, pick.stockQty])),
    ).toEqual([
      [
        ['q-early', 50, 50],
        ['q-late', 100, 10],
      ],
      [['q-late', 90, 50]],
    ]);
    expect(plan.valueAtCost).toEqual({ currency: 'INR', value: '220.00' });
  });
});

describe('transfer to another legal entity', () => {
  const intercompany = transferRow({
    legalEntityId: 'le-2',
    supplyingRegistrationId: 'reg-ts',
    receivingRegistrationId: 'reg-ka',
    transferMarkupPercent: '10.00',
    paymentTermId: 'pt-30',
  });

  it('sells each quant at its cost marked up, which becomes its cost at the receiving site', async () => {
    const { service, quantsService, linesRepository, salesInvoicesService } = setup({ transfer: intercompany });
    await service.create(issueDto(), headers, INR);
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith(expect.objectContaining({ unitCost: 220n }));
    expect(linesRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ unitCost: 200n, unitPrice: 220n, stockQty: 30 }),
    ]);
    expect(salesInvoicesService.createForTransferIssue).toHaveBeenCalledWith(
      expect.objectContaining({
        buyerLegalEntityId: 'le-2',
        lines: [expect.objectContaining({ taxableValue: 6600n })],
        payment: { paymentTermId: 'pt-30', dueDate: '2027-01-14' },
      }),
    );
  });

  it('books the invoice at the receiving legal entity, held until the site receives it, and comes back', async () => {
    const { service, calls, issuesRepository, supplierBillingService, supplierBillingHoldsService } = setup({
      transfer: intercompany,
    });
    await service.create(issueDto(), headers, INR);
    expect(calls.slice(calls.indexOf('invoice'))).toEqual([
      'invoice',
      'enter:site-receive',
      'billing',
      'holds',
      'enter:site-supply',
    ]);
    expect(issuesRepository.enterSite).toHaveBeenCalledWith('site-receive', 'le-2');
    expect(supplierBillingService.createIntercompany).toHaveBeenCalledWith(
      expect.objectContaining({
        siteId: 'site-receive',
        legalEntityId: 'le-2',
        supplierId: 'sup-internal',
        salesInvoiceId: 'inv-1',
        partyTaxRegistrationId: 'reg-ts',
        documentNumber: 'ST/26-27/00001',
        dueDate: '2027-01-14',
        lines: [
          expect.objectContaining({
            stockTransferItemId: 'sti-1',
            primaryQty: '30',
            unitPrice: 220n,
            taxAmount: 330n,
            lineTotal: 6930n,
          }),
        ],
      }),
    );
    expect(supplierBillingHoldsService.sync).toHaveBeenCalledWith('bill-1', 'INR');
  });

  it('books nothing at the receiving site within one legal entity', async () => {
    const { service, supplierBillingService, paymentTermRulesService } = setup({
      transfer: transferRow({ supplyingRegistrationId: 'reg-ts', receivingRegistrationId: 'reg-ka' }),
    });
    await service.create(issueDto(), headers, INR);
    expect(supplierBillingService.createIntercompany).not.toHaveBeenCalled();
    expect(paymentTermRulesService.findFinalDueDate).not.toHaveBeenCalled();
  });

  it('refuses a transfer to another legal entity requested without its terms', async () => {
    const { service } = setup({ transfer: { ...intercompany, transferMarkupPercent: null, paymentTermId: null } });
    await expect(service.create(issueDto(), headers, INR)).rejects.toThrow(BadRequestException);
  });
});

describe('StockTransferIssuesService.reverse', () => {
  const reverseDto = { issueId: 'iss-1', reason: 'Sent by mistake', supplyingSite: context('site-supply') };
  const intercompany = transferRow({
    status: 'REQUESTED',
    supplyingLegalEntityId: 'le-2',
    transferMarkupPercent: '10.00',
    paymentTermId: 'pt-30',
  });

  it('returns the stock to its quants, credits the invoice in full at the transfer price and empties transit', async () => {
    const { service, calls, quantsService, issuesRepository, creditsService } = setup({ transfer: intercompany });
    await service.reverse(reverseDto, headers);

    expect(quantsService.adjustQuantScoped).toHaveBeenNthCalledWith(1, 'q-1', expect.objectContaining({ delta: 30 }));
    expect(quantsService.adjustQuantScoped).toHaveBeenNthCalledWith(
      2,
      'transit-1',
      expect.objectContaining({ delta: -30 }),
    );
    expect(issuesRepository.update).toHaveBeenCalledWith(
      'iss-1',
      expect.objectContaining({ reversedBy: 'user-1', reversalReason: 'Sent by mistake' }),
    );
    expect(creditsService.credit).toHaveBeenCalledWith(
      expect.objectContaining({
        salesInvoiceId: 'si-1',
        source: { type: 'STOCK_TRANSFER_ISSUE', id: 'iss-1' },
        creditDate: '2026-12-15',
        items: [expect.objectContaining({ stockTransferItemId: 'sti-1', taxableValue: 6600n })],
      }),
    );
    expect(calls).toEqual([
      'lock',
      'out:q-1',
      `ledger:${InventoryItemLedgerTypeValues.TRANSFER_OUT}:30`,
      'credit',
      'enter:site-receive',
      'out:transit-1',
      `ledger:${InventoryItemLedgerTypeValues.TRANSFER_IN}:-30`,
      'enter:site-supply',
    ]);
  });

  it('takes back a delivery note without crediting anything', async () => {
    const { service, calls, creditsService } = setup({
      transfer: transferRow({ status: 'REQUESTED' }),
      issueRow: postedIssue({ salesInvoiceId: null }),
      issueLines: [postedLine({ unitPrice: null })],
    });
    await service.reverse(reverseDto, headers);
    expect(creditsService.credit).not.toHaveBeenCalled();
    expect(calls).toContain('enter:site-receive');
  });

  it('refuses once something of the issue arrived (400)', async () => {
    const { service } = setup({ transfer: intercompany, issueLines: [postedLine({ settledQty: 5 })] });
    await expect(service.reverse(reverseDto, headers)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses another site, and an issue already taken back (400)', async () => {
    const { service } = setup({ transfer: intercompany, issueRow: postedIssue({ siteId: 'site-other' }) });
    await expect(service.reverse(reverseDto, headers)).rejects.toBeInstanceOf(BadRequestException);
    const { service: again } = setup({ transfer: intercompany, issueRow: postedIssue({ reversedAt: new Date() }) });
    await expect(again.reverse(reverseDto, headers)).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('transferUnitPrice', () => {
  it('marks the cost up and rounds half up to minor units', () => {
    expect(transferUnitPrice(200n, '5')).toBe(210n);
    expect(transferUnitPrice(333n, '7.5')).toBe(358n);
    expect(transferUnitPrice(200n, '0')).toBe(200n);
  });
});

describe('valueAtCostOf', () => {
  it('rounds the exact value to whole minor units', () => {
    const value = valueAtCostOf([{ quant: quant({ unitCost: 333n }), quantity: new Decimal('0.5'), unitPrice: null }]);
    expect(value).toBe(167n);
  });
});

describe('reachesThreshold', () => {
  it('applies a threshold only in its own currency', () => {
    expect(reachesThreshold(5_000_000n, 'INR', { threshold: 5_000_000n, currencyCode: 'INR' })).toBe(true);
    expect(reachesThreshold(9_000_000n, 'OMR', { threshold: 5_000_000n, currencyCode: 'INR' })).toBe(false);
  });
});
