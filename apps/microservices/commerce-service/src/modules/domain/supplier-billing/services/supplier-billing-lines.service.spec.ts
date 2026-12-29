import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SupplierBillingLineFieldsDto } from '../dto/request/supplier-billing-line-fields.dto';
import type {
  InvoiceableGoodsReceiptRow,
  InvoiceableGoodsReceiptsRepository,
} from '../repositories/invoiceable-goods-receipts.repository';
import type { InvoiceableImportsRepository } from '../repositories/invoiceable-imports.repository';
import type { SupplierBillingDomainRepository } from '../repositories/supplier-billing.repository';
import { SupplierBillingLinesDomainRepository } from '../repositories/supplier-billing-lines.repository';
import { type InvoiceForLines, SupplierBillingLinesDomainService } from './supplier-billing-lines.service';

beforeAll(() => Logger.overrideLogger(false));

const invoice: InvoiceForLines = {
  id: 'inv-1',
  documentNumber: 'INV-1',
  status: 'DRAFT',
  supplierId: 'sup-1',
  siteId: 'site-1',
  currencyCode: 'INR',
  source: 'ENTERED',
};

const receipt = (overrides: Partial<InvoiceableGoodsReceiptRow> = {}): InvoiceableGoodsReceiptRow => ({
  goodsReceiptId: 'gr-1',
  grNumber: 'GR-1',
  poPurchasingOrganizationId: 'po-1',
  goodsReceiptStatus: 'POSTED',
  receivedDate: '2026-11-01 00:00:00+00',
  goodsReceiptItemId: 'gri-1',
  goodsReceiptLotId: 'lot-1',
  lotNumber: 'B1',
  expiryDate: '2028-01-01 00:00:00+00',
  mrp: 12000n,
  lotCount: 1,
  purchaseOrderId: 'po-1',
  purchaseIds: ['pur-1'],
  poNumber: 'PO-1',
  poStatus: 'CONFIRMED',
  invoicing: 'SUPPLIER_INVOICE',
  fromOwnSite: false,
  isEstimatedPrice: false,
  poSupplierId: 'sup-1',
  poSiteId: 'site-1',
  poCurrencyCode: 'INR',
  poExchangeRate: { fromUnits: 1, toUnits: 1 },
  receiptExchangeRate: { fromUnits: 1, toUnits: 1 },
  purchaseOrderItemId: 'poi-1',
  poUomQty: 10,
  poPrimaryUomQty: 100,
  poUnitPrice: 5000n,
  contentUomId: null,
  contentUnitPrice: null,
  contentUomSymbol: null,
  contentUomDecimals: null,
  lotUomQty: null,
  lotPrimaryUomQty: null,
  inventoryItemId: 'item-1',
  inventoryItemName: 'Paracetamol 500',
  uomId: 'uom-strip',
  uomSymbol: 'strip',
  primaryUomSymbol: 'tab',
  acceptedPrimaryQty: 100,
  invoicedPrimaryQty: 0,
  ...overrides,
});

const itemLine = (overrides: Partial<SupplierBillingLineFieldsDto> = {}): SupplierBillingLineFieldsDto => ({
  lineType: 'ITEM',
  purchaseOrderItemId: 'poi-1',
  goodsReceiptItemId: 'gri-1',
  goodsReceiptLotId: 'lot-1',
  invoicedQty: 8,
  freeQty: 1,
  unitPrice: { currency: 'INR', value: '50.00' },
  ...overrides,
});

function setup(row: InvoiceableGoodsReceiptRow | undefined, imports: Record<string, jest.Mock> = {}) {
  const repository = new SupplierBillingLinesDomainRepository({} as PrimaryDatabaseService);
  const invoiceable = {
    findForLine: jest.fn().mockResolvedValue(row),
  } as unknown as InvoiceableGoodsReceiptsRepository;
  const service = new SupplierBillingLinesDomainService(
    repository,
    {} as SupplierBillingDomainRepository,
    invoiceable,
    imports as unknown as InvoiceableImportsRepository,
  );
  return { service, invoiceable };
}

describe('SupplierBillingLinesDomainService.prepare — imports', () => {
  const cost = {
    id: 'cost-1',
    consignmentNumber: 'IMP-1',
    siteId: 'site-1',
    payeeSupplierId: 'sup-1',
    currencyCode: 'USD',
    amount: 500n,
  };
  const costLine: SupplierBillingLineFieldsDto = {
    lineType: 'IMPORT_COST',
    importConsignmentCostId: 'cost-1',
    unitPrice: { currency: 'INR', value: '410.00' },
  };
  const duty = {
    id: 'decl-2',
    declarationNumber: 'BOE-9',
    consignmentNumber: 'IMP-1',
    siteId: 'site-1',
    agentSupplierId: 'sup-1',
    currencyCode: 'INR',
    assessed: '50000',
    claimed: '20000',
  };
  const dutyLine: SupplierBillingLineFieldsDto = {
    lineType: 'DUTY_REIMBURSEMENT',
    customsDeclarationId: 'decl-1',
    unitPrice: { currency: 'INR', value: '300.00' },
  };

  it('settles a cost its supplier bills, in whatever currency it was agreed, once', async () => {
    const isSettled = jest.fn().mockResolvedValue(false);
    const { service } = setup(undefined, { findCost: jest.fn().mockResolvedValue(cost), isSettled });
    const { values } = await service.prepare(invoice, costLine);
    expect(values).toMatchObject({
      lineType: 'IMPORT_COST',
      importConsignmentCostId: 'cost-1',
      customsDeclarationId: null,
      invoicedPrimaryQty: null,
      lineTotal: 41_000n,
    });
    isSettled.mockResolvedValue(true);
    await expect(service.prepare(invoice, costLine)).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a cost another supplier bills', async () => {
    const { service } = setup(undefined, {
      findCost: jest.fn().mockResolvedValue({ ...cost, payeeSupplierId: 'sup-2' }),
    });
    await expect(service.prepare(invoice, costLine)).rejects.toMatchObject({ status: 400 });
  });

  it('asks back duty up to what customs charged on the declaration in force', async () => {
    const { service } = setup(undefined, { findDutyOf: jest.fn().mockResolvedValue(duty) });
    const { values } = await service.prepare(invoice, dutyLine);
    expect(values).toMatchObject({ customsDeclarationId: 'decl-2', importConsignmentCostId: null, lineTotal: 30_000n });
    const more: SupplierBillingLineFieldsDto = { ...dutyLine, unitPrice: { currency: 'INR', value: '300.01' } };
    await expect(service.prepare(invoice, more)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'More Than Customs Charged' }),
    });
  });
});

describe('SupplierBillingLinesDomainService.prepare — item lines', () => {
  it('invoices a posted lot of its PO line in primary units by the line ratio', async () => {
    const { service, invoiceable } = setup(receipt());
    const { values } = await service.prepare(invoice, itemLine(), { excludeLineId: 'line-9' });
    expect(invoiceable.findForLine).toHaveBeenCalledWith('gri-1', 'lot-1', 'line-9');
    expect(values).toMatchObject({
      lineType: 'ITEM',
      purchaseOrderItemId: 'poi-1',
      goodsReceiptItemId: 'gri-1',
      goodsReceiptLotId: 'lot-1',
      invoicedPrimaryQty: 80,
      freePrimaryQty: 10,
      unitPrice: 5000n,
      lineTotal: 40000n,
    });
  });

  it('caps invoiced + free at what the lot accepted less what live lines already invoice', async () => {
    const { service } = setup(receipt({ invoicedPrimaryQty: 20 }));
    await expect(service.prepare(invoice, itemLine())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'More Than Received' }),
    });
    await expect(service.prepare(invoice, itemLine({ invoicedQty: 7, freeQty: 1 }))).resolves.toBeDefined();
  });

  it('invoices goods priced by their content by what the lot holds', async () => {
    const milk = receipt({
      poUomQty: 1000,
      poPrimaryUomQty: 1000,
      acceptedPrimaryQty: 1000,
      contentUomId: 'kg-fat',
      contentUnitPrice: 80_000n,
      contentUomSymbol: 'kg fat',
      contentUomDecimals: 3,
      lotUomQty: 42,
      lotPrimaryUomQty: 1000,
    });
    const byContent = {
      invoicedQty: 1000,
      freeQty: 0,
      unitPrice: { currency: 'INR' as const, value: '800.00' },
      pricedByContent: true,
    };
    const { values } = await setup(milk).service.prepare(invoice, itemLine(byContent));
    expect(values).toMatchObject({
      contentUomId: 'kg-fat',
      contentUnitPrice: 80_000n,
      contentQty: 42,
      unitPrice: 3_360n,
      lineTotal: 3_360_000n,
    });
    await expect(setup(receipt()).service.prepare(invoice, itemLine({ pricedByContent: true }))).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not Priced by Content' }),
    });
  });

  it('invoices only posted receipts', async () => {
    const { service } = setup(receipt({ goodsReceiptStatus: 'DRAFT' }));
    await expect(service.prepare(invoice, itemLine())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Receipt Not Posted' }),
    });
  });

  it('invoices only orders of the invoice supplier and site', async () => {
    for (const row of [receipt({ poSupplierId: 'sup-2' }), receipt({ poSiteId: 'site-2' })]) {
      const { service } = setup(row);
      await expect(service.prepare(invoice, itemLine())).rejects.toMatchObject({
        response: expect.objectContaining({ label: 'Different Supplier or Site' }),
      });
    }
  });

  it('refuses a self-invoiced order line on an entered invoice and allows it on our self-invoice', async () => {
    const { service } = setup(receipt({ invoicing: 'SELF_INVOICING' }));
    await expect(service.prepare(invoice, itemLine())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Self-Invoiced Order Line' }),
    });
    await expect(service.prepare({ ...invoice, source: 'SELF_INVOICED' }, itemLine())).resolves.toBeDefined();
  });

  it("takes a self-invoiced line at an estimated price on the supplier's invoice", async () => {
    const { service } = setup(receipt({ invoicing: 'SELF_INVOICING', isEstimatedPrice: true }));
    await expect(service.prepare(invoice, itemLine())).resolves.toBeDefined();
  });

  it('invoices only orders in the invoice currency', async () => {
    const { service } = setup(receipt({ poCurrencyCode: 'USD' }));
    await expect(service.prepare(invoice, itemLine())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Different Currency' }),
    });
  });

  it('rejects a receipt item of another PO line', async () => {
    const { service } = setup(receipt({ purchaseOrderItemId: 'poi-2' }));
    await expect(service.prepare(invoice, itemLine())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Receipt Not On Order Line' }),
    });
  });

  it('requires the lot of an item received in lots, and refuses a lot that is not the item’s', async () => {
    const lotRequired = setup(receipt({ goodsReceiptLotId: null }));
    await expect(lotRequired.service.prepare(invoice, itemLine({ goodsReceiptLotId: null }))).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Lot Required' }),
    });
    const foreignLot = setup(receipt({ goodsReceiptLotId: null, lotNumber: null }));
    await expect(foreignLot.service.prepare(invoice, itemLine({ goodsReceiptLotId: 'lot-x' }))).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Lot Not On Receipt' }),
    });
  });

  it('invoices a receipt item without lots against the item itself', async () => {
    const { service } = setup(receipt({ lotCount: 0, goodsReceiptLotId: null, lotNumber: null }));
    const { values } = await service.prepare(invoice, itemLine({ goodsReceiptLotId: undefined }));
    expect(values.goodsReceiptLotId).toBeNull();
  });

  it('rejects amounts in another currency than the invoice', async () => {
    const { service } = setup(receipt());
    await expect(
      service.prepare(invoice, itemLine({ unitPrice: { currency: 'USD', value: '1.00' } })),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Wrong currency' }) });
  });

  it('reports a missing receipt item', async () => {
    const { service } = setup(undefined);
    await expect(service.prepare(invoice, itemLine())).rejects.toBeInstanceOf(NotFoundException);
  });
});

const chargeLine = (overrides: Partial<SupplierBillingLineFieldsDto> = {}): SupplierBillingLineFieldsDto => ({
  lineType: 'CHARGE',
  unitPrice: { currency: 'INR', value: '250.00' },
  ...overrides,
});

describe('SupplierBillingLinesDomainService.prepare — charge lines', () => {
  it('takes a charge as one amount with no PO, receipt or kind of its own', async () => {
    const { service, invoiceable } = setup(undefined);
    const { label, values } = await service.prepare(invoice, {
      lineType: 'CHARGE',
      description: 'Freight',
      unitPrice: { currency: 'INR', value: '250.00' },
      taxAmount: { currency: 'INR', value: '45.00' },
    });
    expect(invoiceable.findForLine).not.toHaveBeenCalled();
    expect(label).toBe('Freight');
    expect(values).toMatchObject({
      lineType: 'CHARGE',
      purchaseOrderItemId: null,
      goodsReceiptItemId: null,
      goodsReceiptLotId: null,
      inventoryItemId: null,
      invoicedQty: null,
      lineTotal: 29500n,
    });
  });

  it('refuses an amount in another currency than the invoice', async () => {
    const { service } = setup(undefined);
    await expect(
      service.prepare(invoice, chargeLine({ taxAmount: { currency: 'USD', value: '1.00' } })),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Wrong currency',
        errors: [{ field: 'taxAmount', message: 'Must be in INR' }],
      }),
    });
  });

  it('refuses a discount larger than the charge', async () => {
    const { service } = setup(undefined);
    await expect(
      service.prepare(invoice, chargeLine({ discountAmount: { currency: 'INR', value: '300.00' } })),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Discount too large' }) });
  });
});

describe('SupplierBillingLinesDomainService billing more than received', () => {
  // 1,350 sachets ordered at 18.80, 1,300 received
  const sachets = {
    poUomQty: 1350,
    poPrimaryUomQty: 1350,
    poUnitPrice: 1880n,
    lotNumber: 'ORS2411',
    acceptedPrimaryQty: 1300,
  };
  const orderLine = {
    purchaseOrderItemId: 'poi-1',
    purchaseOrderId: 'po-1',
    poNumber: 'PO-1',
    poStatus: 'CONFIRMED',
    poSupplierId: 'sup-1',
    poSiteId: 'site-1',
    poCurrencyCode: 'INR',
    poUomQty: 1350,
    poPrimaryUomQty: 1350,
    poUnitPrice: 1880n,
    contentUnitPrice: null,
    invoicing: 'SUPPLIER_INVOICE',
    invoiceMatching: 'GOODS_RECEIPT',
    fromOwnSite: false,
    isEstimatedPrice: false,
    inventoryItemId: 'item-1',
    inventoryItemName: 'ORS',
    uomId: 'uom-sachet',
    receivedPrimaryQty: 1300,
    openPrimaryQty: 50,
  };
  const printed = itemLine({
    invoicedQty: 1310,
    freeQty: 0,
    unitPrice: { currency: 'INR', value: '18.80' },
    taxAmount: { currency: 'INR', value: '1231.40' },
  });
  const overSetup = (line: object = orderLine) => {
    const { service, invoiceable } = setup(receipt(sachets));
    Object.assign(invoiceable, { findOrderLine: jest.fn().mockResolvedValue(line) });
    return service;
  };

  it('keeps the printed quantity and amount, with what did not come on a line of its own', async () => {
    const lines = await overSetup().prepareEntered(invoice, printed);
    expect(lines.map(({ values }) => values)).toEqual([
      expect.objectContaining({
        goodsReceiptItemId: 'gri-1',
        goodsReceiptLotId: 'lot-1',
        invoicedQty: 1300,
        taxAmount: 122_200n,
        lineTotal: 2_566_200n,
      }),
      expect.objectContaining({
        goodsReceiptItemId: null,
        goodsReceiptLotId: null,
        invoicedQty: 10,
        invoicedPrimaryQty: 10,
        taxAmount: 940n,
        lineTotal: 19_740n,
      }),
    ]);
  });

  it('keeps one line for what the receipt covers', async () => {
    const lines = await overSetup().prepareEntered(invoice, { ...printed, invoicedQty: 1300 });
    expect(lines).toHaveLength(1);
    expect(lines[0].values).toMatchObject({ goodsReceiptItemId: 'gri-1', invoicedQty: 1300 });
  });

  it('takes an invoice before any goods only when the line is matched to the order', async () => {
    const before = { ...printed, goodsReceiptItemId: null, goodsReceiptLotId: null };
    const nothingReceived = { ...orderLine, receivedPrimaryQty: 0 };
    await expect(overSetup(nothingReceived).prepareEntered(invoice, before)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing Received Yet' }),
    });
    const matched = { ...nothingReceived, invoiceMatching: 'PURCHASE_ORDER' };
    await expect(overSetup(matched).prepareEntered(invoice, before)).resolves.toHaveLength(1);
    await expect(overSetup({ ...matched, poStatus: 'DRAFT' }).prepareEntered(invoice, before)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Order Not Sent' }),
    });
  });

  it('puts late goods on the line waiting for them and leaves what still did not come waiting', async () => {
    const { service } = setup(undefined);
    const update = jest.fn();
    const createMany = jest.fn();
    Object.assign((service as unknown as { repository: object }).repository, { update, createMany });
    const waiting = {
      id: 'line-2',
      purchaseOrderItemId: 'poi-1',
      goodsReceiptItemId: null,
      goodsReceiptLotId: null,
      invoicedQty: 10,
      freeQty: 0,
      unitPrice: 1880n,
      discountAmount: 0n,
      taxAmount: 940n,
      lineTotal: 19_740n,
    };
    await service.matchToReceipts(
      [waiting as never],
      [receipt({ ...sachets, goodsReceiptItemId: 'gri-2', goodsReceiptLotId: 'lot-2', acceptedPrimaryQty: 6 })],
    );
    expect(update).toHaveBeenCalledWith(
      'line-2',
      expect.objectContaining({ goodsReceiptItemId: 'gri-2', invoicedQty: 6, taxAmount: 564n, lineTotal: 11_844n }),
    );
    expect(createMany).toHaveBeenCalledWith([
      expect.objectContaining({ goodsReceiptItemId: null, invoicedQty: 4, taxAmount: 376n, lineTotal: 7_896n }),
    ]);
  });
});
