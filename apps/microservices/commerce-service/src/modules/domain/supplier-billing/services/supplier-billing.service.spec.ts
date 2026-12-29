import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { InvoiceableGoodsReceiptsRepository } from '../repositories/invoiceable-goods-receipts.repository';
import type { InvoiceableImportsRepository } from '../repositories/invoiceable-imports.repository';
import type { SupplierBillingDomainRepository, SupplierBillingRow } from '../repositories/supplier-billing.repository';
import type { SupplierBillingHoldsDomainRepository } from '../repositories/supplier-billing-holds.repository';
import type { SupplierBillingLinesDomainRepository } from '../repositories/supplier-billing-lines.repository';
import { type SupplierBillingCreateContext, SupplierBillingDomainService } from './supplier-billing.service';

beforeAll(() => Logger.overrideLogger(false));

const invoice = (overrides: Partial<SupplierBillingRow> = {}): SupplierBillingRow =>
  ({
    id: 'inv-1',
    documentNumber: 'INV-1',
    supplierId: 'sup-1',
    documentType: 'INVOICE',
    status: 'DRAFT',
    currencyCode: 'INR',
    exchangeRate: { fromUnits: 1, toUnits: 1 },
    taxDate: '2026-11-01',
    ...overrides,
  }) as SupplierBillingRow;

const context: SupplierBillingCreateContext = {
  siteId: 'site-1',
  leCurrencyCode: 'INR',
  supplierCurrencyCode: 'INR',
  supplierCurrencyCodes: ['INR', 'USD'],
  paymentTermId: 'pt-1',
  dueDate: '2026-12-01',
  partyTaxRegistrationId: 'gstin-1',
};

const createDto = {
  supplierId: 'sup-1',
  purchasingOrganizationId: 'po-1',
  documentNumber: 'INV-1',
  documentDate: '2026-11-01',
};

function serviceWith(repository: Record<string, jest.Mock>) {
  return new SupplierBillingDomainService(
    repository as unknown as SupplierBillingDomainRepository,
    {} as SupplierBillingLinesDomainRepository,
    {} as SupplierBillingHoldsDomainRepository,
    {} as InvoiceableGoodsReceiptsRepository,
    {} as InvoiceableImportsRepository,
  );
}

const rejection = (label: string, field?: string) => ({
  response: expect.objectContaining(field ? { label, errors: [expect.objectContaining({ field })] } : { label }),
});

describe('SupplierBillingDomainService lookups', () => {
  it('reports an invoice out of reach', async () => {
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(undefined) });
    await expect(service.findDetailOrThrow('inv-1')).rejects.toMatchObject({ status: 404 });
  });

  it('changes nothing on a cancelled invoice', async () => {
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(invoice({ status: 'CANCELLED' })) });
    await expect(service.findEditableOrThrow('inv-1')).rejects.toMatchObject(rejection('Invoice cancelled'));
  });

  it('changes a credit note only through the invoice it corrects', async () => {
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(invoice({ documentType: 'CREDIT_NOTE' })) });
    await expect(service.findEditableOrThrow('inv-1')).rejects.toMatchObject(rejection('Follows Its Invoice'));
  });

  it('posts or deletes only a draft, saying what to do instead', async () => {
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(invoice({ status: 'POSTED' })) });
    await expect(service.findDraftOrThrow('inv-1', 'post')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Invoice is not a draft',
        detail: 'Invoice "INV-1" is already posted.',
      }),
    });
    await expect(service.findDraftOrThrow('inv-1', 'delete')).rejects.toMatchObject({
      response: expect.objectContaining({ detail: 'Invoice "INV-1" is posted; cancel it instead of deleting it.' }),
    });
  });
});

describe('SupplierBillingDomainService.findOrderPaymentTermId', () => {
  it("returns the term of the orders the invoice's lines invoice", async () => {
    const service = serviceWith({ findOrderPaymentTermIds: jest.fn().mockResolvedValue(['net-15']) });
    await expect(service.findOrderPaymentTermId(invoice())).resolves.toBe('net-15');
  });

  it('returns nothing when no line is on an order with a term', async () => {
    const service = serviceWith({ findOrderPaymentTermIds: jest.fn().mockResolvedValue([]) });
    await expect(service.findOrderPaymentTermId(invoice())).resolves.toBeUndefined();
  });

  it('refuses an invoice of orders on different terms', async () => {
    const service = serviceWith({ findOrderPaymentTermIds: jest.fn().mockResolvedValue(['net-15', 'net-30']) });
    await expect(service.findOrderPaymentTermId(invoice())).rejects.toMatchObject(
      rejection('Orders on Different Payment Terms'),
    );
  });
});

describe('SupplierBillingDomainService.create', () => {
  it('refuses a currency the supplier does not trade in', async () => {
    await expect(serviceWith({}).create({ ...createDto, currencyCode: 'EUR' }, context)).rejects.toMatchObject(
      rejection('Currency Not Accepted', 'currencyCode'),
    );
  });

  it('asks for an exchange rate on a foreign-currency invoice', async () => {
    await expect(serviceWith({}).create({ ...createDto, currencyCode: 'USD' }, context)).rejects.toMatchObject(
      rejection('Exchange Rate Required', 'exchangeRate'),
    );
  });

  it('refuses an invoice number the supplier already used', async () => {
    const service = serviceWith({ isDocumentNumberTaken: jest.fn().mockResolvedValue(true) });
    await expect(service.create(createDto, context)).rejects.toMatchObject(
      rejection('Invoice already entered', 'documentNumber'),
    );
  });
});

describe('SupplierBillingDomainService.assertUpdatable', () => {
  it('refuses a repeated invoice number', async () => {
    const service = serviceWith({ isDocumentNumberTaken: jest.fn().mockResolvedValue(true) });
    await expect(
      service.assertUpdatable(invoice(), { id: 'inv-1', documentNumber: 'INV-2' }, 'INR'),
    ).rejects.toMatchObject(rejection('Invoice already entered', 'documentNumber'));
  });

  it('locks the tax date once posted', async () => {
    await expect(
      serviceWith({}).assertUpdatable(invoice({ status: 'POSTED' }), { id: 'inv-1', taxDate: '2026-11-02' }, 'INR'),
    ).rejects.toMatchObject(rejection('Tax Date Locked', 'taxDate'));
  });

  it('keeps the rate at 1 for an invoice in the legal entity currency', async () => {
    await expect(
      serviceWith({}).assertUpdatable(invoice(), { id: 'inv-1', exchangeRate: { fromUnits: 1, toUnits: 2 } }, 'INR'),
    ).rejects.toMatchObject(rejection('Exchange rate is 1', 'exchangeRate'));
  });
});

describe('SupplierBillingDomainService.syncRefusalCredit', () => {
  // 10 of 1,310 sachets billed at 18.80 with 5% tax, not received
  const refused = {
    id: 'line-2',
    supplierBillingId: 'inv-1',
    invoicedQty: 10,
    discountAmount: 0n,
    taxAmount: 940n,
    lineTotal: 19740n,
    isRefused: true,
  };

  function creditSetup(status: 'DRAFT' | 'POSTED' | 'CANCELLED', refusedLines: object[], note?: { id: string }) {
    const repository = {
      findDetail: jest.fn().mockResolvedValue(invoice({ status, source: 'ENTERED', documentType: 'INVOICE' })),
      findRefusalCredit: jest.fn().mockResolvedValue(note),
      findIdByDocumentNumber: jest.fn().mockResolvedValue(undefined),
      findOne: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'note-1' }),
    };
    const lines = { findRefused: jest.fn().mockResolvedValue(refusedLines), createMany: jest.fn() };
    const service = new SupplierBillingDomainService(
      repository as unknown as SupplierBillingDomainRepository,
      lines as unknown as SupplierBillingLinesDomainRepository,
      {} as SupplierBillingHoldsDomainRepository,
      {} as InvoiceableGoodsReceiptsRepository,
      {} as InvoiceableImportsRepository,
    );
    jest.spyOn(service as never, 'assertDocumentNumberFree').mockResolvedValue(undefined as never);
    return { service, repository, lines };
  }

  it('credits what a posted invoice bills and we refused', async () => {
    const { service, repository, lines } = creditSetup('POSTED', [refused]);
    await service.syncRefusalCredit({ id: 'inv-1' });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: 'CREDIT_NOTE',
        correctsBillingId: 'inv-1',
        documentNumber: 'INV-1-R',
        status: 'POSTED',
        subtotal: 18800n,
        taxAmount: 940n,
        totalAmount: 19740n,
      }),
    );
    expect(lines.createMany).toHaveBeenCalledWith([expect.objectContaining({ supplierBillingId: 'note-1' })]);
  });

  it('takes the credit note back once nothing is refused or the invoice is cancelled', async () => {
    const kept = creditSetup('POSTED', [], { id: 'note-1' });
    await kept.service.syncRefusalCredit({ id: 'inv-1' });
    expect(kept.repository.delete).toHaveBeenCalledWith('note-1');
    expect(kept.repository.create).not.toHaveBeenCalled();

    const cancelled = creditSetup('CANCELLED', [refused], { id: 'note-1' });
    await cancelled.service.syncRefusalCredit({ id: 'inv-1' });
    expect(cancelled.repository.delete).toHaveBeenCalledWith('note-1');
    expect(cancelled.repository.create).not.toHaveBeenCalled();
  });

  it('credits nothing before the invoice is posted', async () => {
    const { service, repository } = creditSetup('DRAFT', [refused]);
    await service.syncRefusalCredit({ id: 'inv-1' });
    expect(repository.create).not.toHaveBeenCalled();
  });
});
