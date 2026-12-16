import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { ResolvedLineTaxes } from '../dto/entity/resolved-taxes.dto';
import type { CreateTransferIssueInvoiceInput } from '../dto/request/create-transfer-issue-invoice.dto';
import type { SalesInvoiceLinesDomainRepository } from '../repositories/sales-invoice-lines.repository';
import type { InvoiceRegistration, SalesInvoicesDomainRepository } from '../repositories/sales-invoices.repository';
import type { InvoiceNumbersDomainService } from './invoice-numbers.service';
import type { SalesInvoicePaymentsDomainService } from './sales-invoice-payments.service';
import { SalesInvoicesDomainService } from './sales-invoices.service';
import type { TaxResolutionDomainService } from './tax-resolution.service';

beforeAll(() => Logger.overrideLogger(false));

const registration = (overrides: Partial<InvoiceRegistration> = {}): InvoiceRegistration => ({
  id: 'reg-ts',
  partyLegalEntityId: 'le-1',
  partyLegalName: 'PVS Pharma LLP',
  countryCode: 'IN',
  jurisdictionId: 'juris-ts',
  registrationNumber: '36AAZFP5239K1ZD',
  scheme: 'REGULAR',
  isActive: true,
  eInvoicingRequired: false,
  ...overrides,
});

const input = (overrides: Partial<CreateTransferIssueInvoiceInput> = {}): CreateTransferIssueInvoiceInput => ({
  siteId: 'site-wh',
  legalEntityId: 'le-1',
  buyerSiteId: 'site-blr',
  buyerLegalEntityId: 'le-1',
  sellerRegistrationId: 'reg-ts',
  buyerRegistrationId: 'reg-ka',
  fiscalYearStartMonth: 4,
  sourceId: 'issue-1',
  invoiceDate: '2026-12-15',
  currencyCode: 'INR',
  lines: [
    {
      stockTransferItemId: 'sti-1',
      inventoryItemId: 'item-1',
      uomId: 'uom-strip',
      unitQty: '3',
      stockQty: '30',
      taxableValue: 10000n,
    },
    {
      stockTransferItemId: 'sti-2',
      inventoryItemId: 'item-2',
      uomId: 'uom-box',
      unitQty: '1',
      stockQty: '10',
      taxableValue: 25050n,
    },
  ],
  payment: null,
  ...overrides,
});

const resolvedLine = (inventoryItemId: string, taxableValue: bigint, igst: bigint): ResolvedLineTaxes => ({
  inventoryItemId,
  taxClassId: 'class-medicines',
  taxGroupId: 'group-gst-5',
  taxableValue,
  taxAmount: igst,
  taxes: [
    {
      taxComponentId: 'comp-igst',
      componentCode: 'igst',
      componentName: 'IGST',
      rate: '5.0000',
      taxableValue,
      taxAmount: igst,
    },
  ],
});

function setup(registrations: InvoiceRegistration[]) {
  const repository = {
    findRegistrations: jest.fn().mockResolvedValue(registrations),
    findItems: jest.fn().mockResolvedValue([
      { id: 'item-1', name: 'Dolo 650', sku: 'dolo-650', commodityCode: '30049099', taxClassId: 'class-medicines' },
      { id: 'item-2', name: 'Crocin', sku: 'crocin', commodityCode: null, taxClassId: 'class-medicines' },
    ]),
    findUnits: jest.fn().mockResolvedValue([
      { id: 'uom-strip', symbol: 'strip' },
      { id: 'uom-box', symbol: 'box' },
    ]),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
    create: jest.fn().mockResolvedValue({ id: 'invoice-1' }),
  };
  const linesRepository = {
    createMany: jest.fn(
      async (rows: { lineNumber: number; unitPrice: bigint; lineTotal: bigint; uomSymbol: string }[]) =>
        rows.map((row) => ({ ...row, id: `line-${row.lineNumber}` })),
    ),
    createTaxes: jest.fn().mockResolvedValue(undefined),
  };
  const taxResolution = {
    resolve: jest.fn().mockResolvedValue([resolvedLine('item-1', 10000n, 500n), resolvedLine('item-2', 25050n, 1253n)]),
  };
  const invoiceNumbers = { next: jest.fn().mockResolvedValue('ST/26-27/00001') };
  const service = new SalesInvoicesDomainService(
    repository as unknown as SalesInvoicesDomainRepository,
    linesRepository as unknown as SalesInvoiceLinesDomainRepository,
    taxResolution as unknown as TaxResolutionDomainService,
    invoiceNumbers as unknown as InvoiceNumbersDomainService,
    {} as SalesInvoicePaymentsDomainService,
  );
  return { service, repository, linesRepository, taxResolution, invoiceNumbers };
}

const sellerAndBuyer = (buyer: Partial<InvoiceRegistration> = {}) => [
  registration(),
  registration({ id: 'reg-ka', jurisdictionId: 'juris-ka', registrationNumber: '29AAZFP5239K1ZB', ...buyer }),
];

describe('SalesInvoicesDomainService.createForTransferIssue', () => {
  it('totals the lines and their tax and writes the invoice, lines and taxes', async () => {
    const { service, repository, linesRepository, taxResolution } = setup(sellerAndBuyer());
    const created = await service.createForTransferIssue(input());

    expect(created).toEqual({
      id: 'invoice-1',
      invoiceNumber: 'ST/26-27/00001',
      subtotal: 35050n,
      taxAmount: 1753n,
      totalAmount: 36803n,
      lines: [
        { unitPrice: 3333n, taxableValue: 10000n, taxAmount: 500n },
        { unitPrice: 25050n, taxableValue: 25050n, taxAmount: 1253n },
      ],
    });
    expect(taxResolution.resolve).toHaveBeenCalledWith(
      expect.objectContaining({
        countryCode: 'IN',
        placeOfSupplyJurisdictionId: 'juris-ka',
        sameJurisdiction: false,
      }),
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        sellerRegistrationNumber: '36AAZFP5239K1ZD',
        buyerRegistrationNumber: '29AAZFP5239K1ZB',
        sellerLegalName: 'PVS Pharma LLP',
        placeOfSupplyJurisdictionId: 'juris-ka',
        subtotal: 35050n,
        taxAmount: 1753n,
        totalAmount: 36803n,
      }),
    );
    const [lines] = linesRepository.createMany.mock.calls[0];
    // 100.00 over 3 strips = 33.333… → 33.33 a strip
    expect(
      lines.map((row: { unitPrice: bigint; lineTotal: bigint; uomSymbol: string }) => [
        row.unitPrice,
        row.lineTotal,
        row.uomSymbol,
      ]),
    ).toEqual([
      [3333n, 10500n, 'strip'],
      [25050n, 26303n, 'box'],
    ]);
    expect(linesRepository.createTaxes).toHaveBeenCalledWith([
      expect.objectContaining({ salesInvoiceLineId: 'line-1', taxAmount: 500n, rate: '5.0000' }),
      expect.objectContaining({ salesInvoiceLineId: 'line-2', taxAmount: 1253n }),
    ]);
  });

  it('tells the engine when both registrations are in the same state', async () => {
    const { service, taxResolution } = setup(sellerAndBuyer({ jurisdictionId: 'juris-ts' }));
    await service.createForTransferIssue(input());
    expect(taxResolution.resolve).toHaveBeenCalledWith(expect.objectContaining({ sameJurisdiction: true }));
  });

  it('refuses one registration on both sides', async () => {
    const { service, repository } = setup(sellerAndBuyer());
    await expect(service.createForTransferIssue(input({ buyerRegistrationId: 'reg-ts' }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("refuses a registration that isn't its legal entity's", async () => {
    const { service } = setup(sellerAndBuyer({ partyLegalEntityId: 'le-other' }));
    await expect(service.createForTransferIssue(input())).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a composition registration', async () => {
    const { service } = setup(sellerAndBuyer({ scheme: 'COMPOSITION' }));
    await expect(service.createForTransferIssue(input())).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a line without a quantity before numbering anything', async () => {
    const { service, invoiceNumbers } = setup(sellerAndBuyer());
    await expect(
      service.createForTransferIssue(
        input({
          lines: [
            {
              stockTransferItemId: 'sti-1',
              inventoryItemId: 'item-1',
              uomId: 'uom-strip',
              unitQty: '0',
              stockQty: '0',
              taxableValue: 0n,
            },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(invoiceNumbers.next).not.toHaveBeenCalled();
  });

  it('takes no number when tax cannot be worked out', async () => {
    const { service, taxResolution, invoiceNumbers } = setup(sellerAndBuyer());
    taxResolution.resolve.mockRejectedValue(new BadRequestException({ label: 'No Tax Rate', detail: 'x' }));
    await expect(service.createForTransferIssue(input())).rejects.toBeInstanceOf(BadRequestException);
    expect(invoiceNumbers.next).not.toHaveBeenCalled();
  });
});
