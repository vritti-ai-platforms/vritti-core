import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { SupplierBillingService } from './supplier-billing.service';

beforeAll(() => Logger.overrideLogger(false));

const invoice = { id: 'inv-1', documentNumber: 'DPD/0412', documentDate: '2026-12-05', paymentTermId: 'net-30' };

function setup(orderPaymentTermId: string | undefined) {
  const invoicesService = {
    findOrderPaymentTermId: jest.fn().mockResolvedValue(orderPaymentTermId),
    setPaymentTerm: jest.fn(),
  };
  const paymentTermsService = { findByIdOrThrow: jest.fn().mockImplementation(async (id: string) => ({ id })) };
  const paymentTermRulesService = { findFinalDueDate: jest.fn().mockResolvedValue('2026-12-20') };
  const service = new (SupplierBillingService as unknown as new (...deps: unknown[]) => SupplierBillingService)(
    {},
    invoicesService,
    {},
    {},
    {},
    {},
    {},
    paymentTermsService,
    paymentTermRulesService,
    {},
    {},
    {},
    {},
    {},
  );
  return { service, invoicesService, paymentTermRulesService };
}

describe('SupplierBillingService.followOrderPaymentTerm', () => {
  it("moves an invoice onto its order's term, due from the invoice date", async () => {
    const { service, invoicesService, paymentTermRulesService } = setup('net-15');
    await service.followOrderPaymentTerm(invoice);
    expect(paymentTermRulesService.findFinalDueDate).toHaveBeenCalledWith({ id: 'net-15' }, '2026-12-05');
    expect(invoicesService.setPaymentTerm).toHaveBeenCalledWith(invoice, 'net-15', '2026-12-20');
  });

  it("keeps the legal entity's term when no line is on an order with a term", async () => {
    const { service, invoicesService } = setup(undefined);
    await service.followOrderPaymentTerm(invoice);
    expect(invoicesService.setPaymentTerm).not.toHaveBeenCalled();
  });

  it('changes nothing when the invoice is already on the order term', async () => {
    const { service, invoicesService } = setup('net-30');
    await service.followOrderPaymentTerm(invoice);
    expect(invoicesService.setPaymentTerm).not.toHaveBeenCalled();
  });
});

describe('SupplierBillingService.create', () => {
  it('refuses an invoice from one of our own sites, though it sells to this company on a payment term', async () => {
    const service = Object.create(SupplierBillingService.prototype) as SupplierBillingService;
    const create = jest.fn();
    Object.assign(service, {
      supplierTermsService: {
        findBySupplierAndSiteOrThrow: jest
          .fn()
          .mockResolvedValue({ paymentTermId: 'net-30', purchaseWay: { fromOwnSite: true } }),
      },
      invoicesService: { create },
    });
    await expect(
      service.create({ supplierId: 'own-site' } as never, { siteId: 'site-1', leCurrencyCode: 'INR' } as never),
    ).rejects.toMatchObject({ response: { label: 'Billed by Our Company' } });
    expect(create).not.toHaveBeenCalled();
  });
});
