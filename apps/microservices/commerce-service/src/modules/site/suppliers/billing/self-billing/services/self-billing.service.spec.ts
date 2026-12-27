import 'reflect-metadata';
import type { InvoiceableGoodsReceiptRow } from '@domain/supplier-billing/repositories/invoiceable-goods-receipts.repository';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import type { SupplierBillingLinesDomainService } from '@domain/supplier-billing/services/supplier-billing-lines.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SupplierBillingService } from '../../root/services/supplier-billing.service';
import { SelfBillingService } from './self-billing.service';

beforeAll(() => Logger.overrideLogger(false));

const row = (overrides: Partial<InvoiceableGoodsReceiptRow> = {}): InvoiceableGoodsReceiptRow =>
  ({
    goodsReceiptId: 'gr-1',
    grNumber: 'GR-1',
    receivedDate: '2026-11-20T09:30:00.000Z',
    goodsReceiptItemId: 'gri-1',
    goodsReceiptLotId: 'lot-1',
    purchaseOrderId: 'po-1',
    poStatus: 'CONFIRMED',
    invoicing: 'SELF_INVOICING',
    fromOwnSite: false,
    isEstimatedPrice: false,
    poSupplierId: 'sup-1',
    poPurchasingOrganizationId: 'pog-1',
    poCurrencyCode: 'INR',
    poExchangeRate: { fromUnits: 1, toUnits: 1 },
    receiptExchangeRate: { fromUnits: 1, toUnits: 1 },
    purchaseOrderItemId: 'poi-1',
    poUomQty: 10,
    poPrimaryUomQty: 100,
    poUnitPrice: 5000n,
    acceptedPrimaryQty: 100,
    invoicedPrimaryQty: 0,
    ...overrides,
  }) as InvoiceableGoodsReceiptRow;

function setup(rows: InvoiceableGoodsReceiptRow[], invoice: Record<string, unknown> = {}) {
  let created = 0;
  const invoicesService = {
    findInvoiceableGoodsReceiptRows: jest.fn().mockResolvedValue(rows),
    generateSelfInvoiceNumber: jest.fn().mockImplementation(async () => `SBI-202611-000${++created}`),
    findEditableOrThrow: jest.fn().mockResolvedValue({
      id: 'inv-1',
      siteId: 'site-1',
      source: 'SELF_INVOICED',
      status: 'POSTED',
      ...invoice,
    }),
    findGoodsReceiptIds: jest.fn().mockResolvedValue(['gr-1']),
  } as unknown as SupplierBillingDomainService;
  const supplierBillingService = {
    create: jest.fn().mockImplementation(async (dto: { documentNumber: string }) => ({
      data: { id: `bill-${dto.documentNumber}` },
    })),
    cancel: jest.fn().mockResolvedValue({ success: true, message: 'Invoice "SBI-1" cancelled.' }),
    followOrderPaymentTerm: jest.fn(),
  } as unknown as SupplierBillingService;
  const linesService = { draftFromReceipts: jest.fn() } as unknown as SupplierBillingLinesDomainService;
  const holdsService = { sync: jest.fn() } as unknown as SupplierBillingHoldsDomainService;
  const database = { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService;
  const service = new SelfBillingService(invoicesService, linesService, holdsService, supplierBillingService, database);
  return { service, supplierBillingService, linesService, holdsService };
}

const site = { siteId: 'site-1', leCurrencyCode: 'INR' };

describe('SelfBillingService.draftForReceipt', () => {
  it('drafts our self-invoice of the self-invoiced lots at the order currency, dated on the receipt', async () => {
    const lots = [row(), row({ goodsReceiptLotId: 'lot-2' })];
    const { service, supplierBillingService, linesService } = setup([
      ...lots,
      row({ goodsReceiptLotId: 'lot-3', invoicing: 'SUPPLIER_INVOICE' }),
    ]);
    await expect(service.draftForReceipt('gr-1', site)).resolves.toEqual(['bill-SBI-202611-0001']);
    expect(supplierBillingService.create).toHaveBeenCalledWith(
      {
        supplierId: 'sup-1',
        purchasingOrganizationId: 'pog-1',
        documentNumber: 'SBI-202611-0001',
        documentDate: '2026-11-20',
        currencyCode: 'INR',
        exchangeRate: { fromUnits: 1, toUnits: 1 },
      },
      site,
      'SELF_INVOICED',
    );
    expect(linesService.draftFromReceipts).toHaveBeenCalledWith({ id: 'bill-SBI-202611-0001' }, lots);
    expect(supplierBillingService.followOrderPaymentTerm).toHaveBeenCalledWith({ id: 'bill-SBI-202611-0001' });
  });

  it('drafts one self-invoice per order currency and rate', async () => {
    const { service } = setup([
      row(),
      row({ purchaseOrderId: 'po-2', poCurrencyCode: 'USD', receiptExchangeRate: { fromUnits: 1, toUnits: 83 } }),
      row({ purchaseOrderId: 'po-3', poCurrencyCode: 'USD', receiptExchangeRate: { fromUnits: 1, toUnits: 84 } }),
    ]);
    await expect(service.draftForReceipt('gr-1', site)).resolves.toHaveLength(3);
  });

  it('drafts nothing for a receipt with nothing self-invoiced left to bill', async () => {
    const { service, supplierBillingService } = setup([
      row({ invoicing: 'SUPPLIER_INVOICE' }),
      row({ goodsReceiptLotId: 'lot-2', invoicedPrimaryQty: 100 }),
      row({ goodsReceiptLotId: 'lot-3', poStatus: 'CANCELLED' }),
      row({ goodsReceiptLotId: 'lot-4', isEstimatedPrice: true }),
    ]);
    await expect(service.draftForReceipt('gr-1', site)).resolves.toEqual([]);
    expect(supplierBillingService.create).not.toHaveBeenCalled();
  });
});

describe('SelfBillingService.cancel', () => {
  it('drafts a fresh self-invoice from the receipts of a cancelled posted one', async () => {
    const { service, supplierBillingService } = setup([row({ invoicedPrimaryQty: 0 })]);
    const result = await service.cancel('inv-1', 'INR');
    expect(supplierBillingService.cancel).toHaveBeenCalledWith('inv-1', 'INR');
    expect(supplierBillingService.create).toHaveBeenCalledTimes(1);
    expect(result.message).toContain('A new self-invoice is drafted');
  });

  it('cancels a supplier invoice without drafting anything', async () => {
    const { service, supplierBillingService } = setup([row()], { source: 'ENTERED' });
    await service.cancel('inv-1', 'INR');
    expect(supplierBillingService.cancel).toHaveBeenCalledWith('inv-1', 'INR');
    expect(supplierBillingService.create).not.toHaveBeenCalled();
  });
});
