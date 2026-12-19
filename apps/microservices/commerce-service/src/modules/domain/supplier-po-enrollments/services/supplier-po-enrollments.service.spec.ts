import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { PurchaseTypeValues } from '@/db/schema';
import type { CreateSupplierPoEnrollmentDto } from '../dto/request/create-supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentsDomainRepository } from '../repositories/supplier-po-enrollments.repository';
import { SupplierPoEnrollmentsDomainService } from './supplier-po-enrollments.service';

beforeAll(() => Logger.overrideLogger(false));

const ordering = {} as never;

const transferDto: CreateSupplierPoEnrollmentDto = {
  supplierId: 'sup-site',
  purchaseType: PurchaseTypeValues.STOCK_TRANSFER,
  paymentTermId: null,
  approvalEnabled: false,
  approverUserIds: [],
  approvalThreshold: null,
  qualityCheckEnabled: false,
  priceTolerancePct: 0,
  estimatedPriceTolerancePct: null,
  qtyTolerancePct: 0,
  minOrderValue: null,
  confirmationRequired: false,
  supplyingCurrencyCode: 'OMR',
};

function serviceWith(supplyingSiteId: string | null) {
  const create = jest.fn().mockResolvedValue({ id: 'enr-1', purchasingOrganizationId: 'po-1' });
  const repository = {
    findSupplier: jest.fn().mockResolvedValue({ id: 'sup-site', supplyingSiteId }),
    findBySupplier: jest.fn().mockResolvedValue(undefined),
    create,
  };
  const service = new SupplierPoEnrollmentsDomainService(
    repository as unknown as SupplierPoEnrollmentsDomainRepository,
  );
  return { service, create };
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
        paymentTermId: null,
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
        label: 'Stock Transfers Are Not Priced',
        errors: ['currencyCode', 'currencyCodes', 'amountTolerance', 'approvalEnabled', 'qualityCheckEnabled'].map(
          (field) => ({ field, message: 'Leave out for a stock transfer' }),
        ),
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('asks an outside supplier for its currencies and amount tolerance', async () => {
    const { service, create } = serviceWith(null);
    const { supplyingCurrencyCode, ...fields } = transferDto;
    await expect(
      service.create(
        { ...fields, supplierId: 'sup-ext', purchaseType: PurchaseTypeValues.STANDARD, paymentTermId: 'term-1' },
        ordering,
        'po-1',
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Currencies Required' }) });
    expect(create).not.toHaveBeenCalled();
  });
});
