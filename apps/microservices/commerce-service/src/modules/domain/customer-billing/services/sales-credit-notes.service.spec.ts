import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CustomerBilling, CustomerBillingLine, CustomerBillingLineTax } from '@/db/schema';
import type { CustomerBillingDomainRepository } from '../repositories/customer-billing.repository';
import type { CustomerBillingLinesDomainRepository } from '../repositories/customer-billing-lines.repository';
import type { CustomerBillingPaymentsDomainService } from './customer-billing-payments.service';
import type { InvoiceNumbersDomainService } from './invoice-numbers.service';
import { creditLine, SalesCreditNotesDomainService } from './sales-credit-notes.service';

beforeAll(() => Logger.overrideLogger(false));

const invoiceLine = (overrides: Partial<CustomerBillingLine> = {}): CustomerBillingLine =>
  ({
    id: 'line-1',
    customerBillingId: 'si-1',
    lineNumber: 1,
    correctsLineId: null,
    inventoryItemId: 'item-1',
    itemName: 'Paracetamol 500mg',
    itemSku: 'para-500',
    commodityCode: '30049099',
    uomId: 'uom-tab',
    uomSymbol: 'tab',
    unitQty: '30.000',
    stockQty: '30.000',
    unitPrice: 220n,
    taxableValue: 6600n,
    taxAmount: 330n,
    lineTotal: 6930n,
    taxClassId: 'class-medicines',
    taxGroupId: 'group-gst-5',
    ...overrides,
  }) as CustomerBillingLine;

const lineTax = (overrides: Partial<CustomerBillingLineTax> = {}): CustomerBillingLineTax =>
  ({
    id: 'tax-cgst',
    customerBillingLineId: 'line-1',
    taxComponentId: 'comp-cgst',
    componentCode: 'cgst',
    componentName: 'CGST',
    rate: '2.5000',
    taxableValue: 6600n,
    taxAmount: 165n,
    ...overrides,
  }) as CustomerBillingLineTax;

const splitTaxes = [
  lineTax(),
  lineTax({ id: 'tax-sgst', taxComponentId: 'comp-sgst', componentCode: 'sgst', componentName: 'SGST' }),
];

describe('creditLine', () => {
  it('credits part of a line with each tax component in the line’s proportion, rounded half up', () => {
    const credited = creditLine(
      { correctsLineId: 'line-1', stockQty: '2', taxableValue: 440n },
      0,
      invoiceLine(),
      splitTaxes,
      [],
      [],
    );
    expect(credited.taxes.map((tax) => tax.taxAmount)).toEqual([11n, 11n]);
    expect(credited).toMatchObject({
      stockQty: '2',
      unitQty: '2',
      unitPrice: 220n,
      taxableValue: 440n,
      taxAmount: 22n,
    });
  });

  it('takes exactly what is left of each tax once the line is credited in full', () => {
    const earlier = invoiceLine({ id: 'cn-line-1', correctsLineId: 'line-1', stockQty: '1.000', taxableValue: 220n });
    const earlierTaxes = [
      lineTax({ customerBillingLineId: 'cn-line-1', taxAmount: 6n }),
      lineTax({ customerBillingLineId: 'cn-line-1', taxComponentId: 'comp-sgst', taxAmount: 6n }),
    ];
    const credited = creditLine(
      { correctsLineId: 'line-1', stockQty: '29', taxableValue: 6380n },
      0,
      invoiceLine(),
      splitTaxes,
      [earlier],
      earlierTaxes,
    );
    expect(credited.taxes.map((tax) => tax.taxAmount)).toEqual([159n, 159n]);
  });

  it('refuses more than is left to credit of the line (400)', () => {
    const earlier = invoiceLine({ id: 'cn-line-1', correctsLineId: 'line-1', stockQty: '29.000', taxableValue: 6380n });
    expect(() =>
      creditLine(
        { correctsLineId: 'line-1', stockQty: '2', taxableValue: 440n },
        0,
        invoiceLine(),
        splitTaxes,
        [earlier],
        [],
      ),
    ).toThrow(BadRequestException);
  });
});

describe('SalesCreditNotesDomainService.create', () => {
  const invoice = (overrides: Partial<CustomerBilling> = {}) =>
    ({
      id: 'si-1',
      documentType: 'INVOICE',
      invoiceNumber: 'ST/26-27/00001',
      invoiceDate: '2026-12-14',
      legalEntityId: 'le-a',
      siteId: 'site-wh',
      sellerRegistrationId: 'reg-ts',
      buyerRegistrationId: 'reg-ka',
      buyerSiteId: 'site-blr',
      buyerLegalEntityId: 'le-b',
      currencyCode: 'INR',
      paymentStatus: 'UNPAID',
      eInvoiceRequired: false,
      ...overrides,
    }) as CustomerBilling;

  function setup(found = invoice()) {
    const repository = {
      findById: jest.fn().mockResolvedValue(found),
      transaction: jest.fn((work: () => Promise<unknown>) => work()),
      create: jest.fn().mockImplementation(async (row) => ({ id: 'cn-1', ...row })),
    };
    const linesRepository = {
      findByInvoice: jest.fn().mockResolvedValue([invoiceLine()]),
      findCorrecting: jest.fn().mockResolvedValue([]),
      findTaxesByInvoice: jest.fn().mockResolvedValue(splitTaxes),
      findTaxesOfLines: jest.fn().mockResolvedValue([]),
      createMany: jest
        .fn()
        .mockImplementation(async (rows: { lineNumber: number }[]) =>
          rows.map((row) => ({ ...row, id: `cn-line-${row.lineNumber}` })),
        ),
      createTaxes: jest.fn().mockResolvedValue(undefined),
    };
    const invoiceNumbers = { next: jest.fn().mockResolvedValue('CN/26-27/00001') };
    const paymentsService = { refreshPaymentStatus: jest.fn().mockResolvedValue('UNPAID') };
    const service = new SalesCreditNotesDomainService(
      repository as unknown as CustomerBillingDomainRepository,
      linesRepository as unknown as CustomerBillingLinesDomainRepository,
      invoiceNumbers as unknown as InvoiceNumbersDomainService,
      paymentsService as unknown as CustomerBillingPaymentsDomainService,
    );
    return { service, repository, linesRepository, invoiceNumbers, paymentsService };
  }

  const input = {
    correctsInvoiceId: 'si-1',
    sourceType: 'STOCK_TRANSFER_RECEIPT' as const,
    sourceId: 'rcp-1',
    creditDate: '2026-12-16',
    fiscalYearStartMonth: 4,
    lines: [{ correctsLineId: 'line-1', stockQty: '2', taxableValue: 440n }],
    createdBy: 'user-1',
  };

  it('numbers the credit note in its own series, copies the parties and lowers what is owed', async () => {
    const { service, repository, invoiceNumbers, paymentsService, linesRepository } = setup();
    const created = await service.create(input);

    expect(invoiceNumbers.next).toHaveBeenCalledWith(
      expect.objectContaining({ documentType: 'CREDIT_NOTE', sellerRegistrationId: 'reg-ts' }),
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: 'CREDIT_NOTE',
        correctsInvoiceId: 'si-1',
        buyerLegalEntityId: 'le-b',
        subtotal: 440n,
        taxAmount: 22n,
        totalAmount: 462n,
      }),
    );
    expect(linesRepository.createTaxes).toHaveBeenCalledWith([
      expect.objectContaining({ customerBillingLineId: 'cn-line-1', taxAmount: 11n }),
      expect.objectContaining({ customerBillingLineId: 'cn-line-1', taxAmount: 11n }),
    ]);
    expect(paymentsService.refreshPaymentStatus).toHaveBeenCalledWith('si-1');
    expect(created).toMatchObject({ invoiceNumber: 'CN/26-27/00001', totalAmount: 462n });
    expect(created.lines[0]).toMatchObject({ unitPrice: 220n, taxAmount: 22n });
  });

  it('refuses to credit a credit note, or to date one before its invoice (400)', async () => {
    await expect(setup(invoice({ documentType: 'CREDIT_NOTE' })).service.create(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(setup().service.create({ ...input, creditDate: '2026-12-01' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
