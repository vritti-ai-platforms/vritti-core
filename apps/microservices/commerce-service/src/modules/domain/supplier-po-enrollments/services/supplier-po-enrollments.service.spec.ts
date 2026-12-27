import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CreateSupplierPoEnrollmentDto } from '../dto/request/create-supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentSiteTermsDomainRepository } from '../repositories/supplier-po-enrollment-site-terms.repository';
import type { SupplierPoEnrollmentsDomainRepository } from '../repositories/supplier-po-enrollments.repository';
import { SupplierPoEnrollmentsDomainService } from './supplier-po-enrollments.service';

beforeAll(() => Logger.overrideLogger(false));

const ordering = {} as never;

const transferDto: CreateSupplierPoEnrollmentDto = {
  supplierId: 'sup-site',
  paymentTermId: 'term-1',
  approvalEnabled: false,
  approverUserIds: [],
  approvalThreshold: null,
  qualityCheckEnabled: false,
  priceTolerancePct: 0,
  estimatedPriceTolerancePct: null,
  qtyTolerancePct: 0,
  minOrderValue: null,
  supplyingCurrencyCode: 'OMR',
};

function serviceWith(supplyingSiteId: string | null) {
  const create = jest.fn().mockResolvedValue({ id: 'enr-1', purchasingOrganizationId: 'po-1' });
  const repository = {
    findSupplier: jest.fn().mockResolvedValue({ id: 'sup-site', supplyingSiteId }),
    findBySupplier: jest.fn().mockResolvedValue(undefined),
    create,
  };
  const siteTerms = { findTermPublished: jest.fn().mockResolvedValue(true), upsert: jest.fn() };
  const service = new SupplierPoEnrollmentsDomainService(
    repository as unknown as SupplierPoEnrollmentsDomainRepository,
    siteTerms as unknown as SupplierPoEnrollmentSiteTermsDomainRepository,
  );
  return { service, create, repository, siteTerms };
}

describe('SupplierPoEnrollmentsDomainService stock transfers', () => {
  it("keeps a site of ours in its legal entity's currency, unpriced", async () => {
    const { service, create } = serviceWith('site-1');
    await service.create(transferDto, ordering, 'po-1');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        currencyCode: 'OMR',
        currencyCodes: ['OMR'],
        amountTolerance: 0n,
        approvalThreshold: null,
        minOrderValue: null,
        paymentTermId: 'term-1',
        confirmation: 'NONE',
        invoicing: 'SUPPLIER_INVOICE',
        ordering: 'ORDER_REQUIRED',
      }),
    );
  });

  it('refuses currencies, amounts and terms sent for a stock transfer', async () => {
    const { service, create } = serviceWith('site-1');
    await expect(
      service.create(
        {
          ...transferDto,
          currencyCode: 'INR',
          currencyCodes: ['INR'],
          amountTolerance: CurrencyAmountDto.from(0n, 'INR'),
          approvalEnabled: true,
          qualityCheckEnabled: true,
        },
        ordering,
        'po-1',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Our Own Sites Are Not Priced',
        errors: ['currencyCode', 'currencyCodes', 'amountTolerance', 'approvalEnabled', 'qualityCheckEnabled'].map(
          (field) => ({ field, message: 'Leave out for one of our own sites' }),
        ),
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('asks an outside supplier for its currencies and amount tolerance', async () => {
    const { service, create } = serviceWith(null);
    const { supplyingCurrencyCode, ...fields } = transferDto;
    await expect(
      service.create({ ...fields, supplierId: 'sup-ext', paymentTermId: 'term-1' }, ordering, 'po-1'),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Currencies Required' }) });
    expect(create).not.toHaveBeenCalled();
  });

  const outside = {
    ...transferDto,
    supplierId: 'sup-ext',
    supplyingCurrencyCode: undefined,
    currencyCode: 'INR',
    currencyCodes: ['INR'],
    amountTolerance: CurrencyAmountDto.from(0n, 'INR'),
  };

  it('takes an announced supplier we invoice ourselves, which one purchase type could not say', async () => {
    const { service, create } = serviceWith(null);
    await service.create(
      { ...outside, confirmation: 'INBOUND_DELIVERY', invoicing: 'SELF_INVOICING', ordering: 'ORDER_REQUIRED' },
      ordering,
      'po-1',
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ confirmation: 'INBOUND_DELIVERY', invoicing: 'SELF_INVOICING' }),
    );
  });

  it('asks an outside supplier for all three controls and refuses announcing goods that have no order', async () => {
    const { service, create } = serviceWith(null);
    await expect(service.create(outside, ordering, 'po-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: ['confirmation', 'invoicing', 'ordering'].map((field) => expect.objectContaining({ field })),
      }),
    });
    await expect(
      service.create(
        {
          ...outside,
          confirmation: 'INBOUND_DELIVERY',
          invoicing: 'SUPPLIER_INVOICE',
          ordering: 'RECEIPT_WITHOUT_ORDER_ALLOWED',
        },
        ordering,
        'po-1',
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'These Do Not Go Together' }) });
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses the controls on one of our own sites', async () => {
    const { service } = serviceWith('site-1');
    await expect(
      service.create({ ...transferDto, invoicing: 'SELF_INVOICING' }, ordering, 'po-1'),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'One of Our Own Sites' }) });
  });
});

describe('SupplierPoEnrollmentsDomainService.setSitePaymentTerm', () => {
  const dto = { supplierId: 'sup-site', siteId: 'site-kondapur', paymentTermId: 'net-15' };
  const between = { receivingLegalEntityId: 'le-sheshu', supplyingLegalEntityId: 'le-healthcare' };
  const enrolled = (supplyingSiteId: string | null) => ({
    id: 'enr-1',
    purchasingOrganizationId: 'po-1',
    supplyingSiteId,
  });

  it("keeps a receiving site's own term on the enrollment", async () => {
    const { service, repository, siteTerms } = serviceWith('site-medchal');
    repository.findBySupplier.mockResolvedValue(enrolled('site-medchal'));
    await service.setSitePaymentTerm(dto, between);
    expect(siteTerms.upsert).toHaveBeenCalledWith({
      purchasingOrganizationId: 'po-1',
      supplierPoEnrollmentId: 'enr-1',
      receivingSiteId: 'site-kondapur',
      paymentTermId: 'net-15',
    });
  });

  it('refuses a site of the supplying company, an outside supplier and a draft term', async () => {
    const { service, repository, siteTerms } = serviceWith('site-medchal');
    repository.findBySupplier.mockResolvedValue(enrolled('site-medchal'));
    await expect(
      service.setSitePaymentTerm(dto, { ...between, receivingLegalEntityId: 'le-healthcare' }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Same Company' }) });
    siteTerms.findTermPublished.mockResolvedValue(false);
    await expect(service.setSitePaymentTerm(dto, between)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Invalid Payment Term' }),
    });
    repository.findBySupplier.mockResolvedValue(enrolled(null));
    await expect(service.setSitePaymentTerm(dto, between)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not One of Our Own Sites' }),
    });
    expect(siteTerms.upsert).not.toHaveBeenCalled();
  });
});
