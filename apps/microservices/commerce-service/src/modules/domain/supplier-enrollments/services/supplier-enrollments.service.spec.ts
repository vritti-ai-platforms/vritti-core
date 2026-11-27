import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { UpdateEnrollmentPurchasingDto } from '../dto/request/update-enrollment-purchasing.dto';
import type { SiteSuppliersDomainRepository } from '../repositories/site-suppliers.repository';
import type { SupplierEnrollmentsDomainRepository } from '../repositories/supplier-enrollments.repository';
import { SupplierEnrollmentsDomainService } from './supplier-enrollments.service';

const enrollment = {
  id: 'enr-1',
  isActive: true,
  isSupplierActive: false,
  purchaseType: 'DIRECT_PURCHASE',
  approvalEnabled: true,
  approvalThreshold: 500000n,
  qualityCheckEnabled: false,
  approverUserIds: ['u-1'],
};

function purchasing(overrides: Partial<UpdateEnrollmentPurchasingDto> = {}): UpdateEnrollmentPurchasingDto {
  return {
    supplierId: 'sup-1',
    siteId: 'site-1',
    purchaseType: 'DIRECT_PURCHASE',
    approvalEnabled: true,
    approverUserIds: ['u-1', 'u-2', 'u-1'],
    approvalThreshold: { currency: 'INR', value: '5000.00' },
    qualityCheckEnabled: true,
    quarantineLocationId: 'loc-1',
    priceTolerancePct: 2,
    qtyTolerancePct: 0,
    amountTolerance: { currency: 'INR', value: '10.50' },
    ...overrides,
  } as UpdateEnrollmentPurchasingDto;
}

function setup(enrolled = true) {
  const update = jest.fn();
  const create = jest.fn().mockResolvedValue({ id: 'enr-new', siteId: 'site-1' });
  const findApprovers = jest.fn().mockResolvedValue([
    { id: 'enr-1', approverUserIds: ['u-1'] },
    { id: 'enr-2', approverUserIds: [] },
  ]);
  const repository = {
    update,
    create,
    findApprovers,
    findSupplier: jest.fn().mockResolvedValue({ id: 'sup-1', partyId: 'party-1' }),
    assertPicksUsable: jest.fn().mockResolvedValue(undefined),
    assertNotEnrolled: jest.fn().mockResolvedValue(undefined),
    findBySupplierAndSite: jest.fn().mockResolvedValue(enrolled ? enrollment : undefined),
    findPurchasingSnapshot: jest
      .fn()
      .mockResolvedValue(enrolled ? { ...enrollment, purchasingBlocked: false } : undefined),
  } as unknown as SupplierEnrollmentsDomainRepository;
  const service = new SupplierEnrollmentsDomainService(repository, {} as SiteSuppliersDomainRepository);
  return { service, update, create, findApprovers };
}

beforeAll(() => Logger.overrideLogger(false));

describe('SupplierEnrollmentsDomainService purchasing settings', () => {
  it('stores the amounts in minor units of the legal entity currency and each approver once', async () => {
    const { service, update } = setup();
    await expect(service.updatePurchasing(purchasing(), 'INR')).resolves.toMatchObject({ success: true });
    expect(update).toHaveBeenCalledWith('enr-1', {
      purchaseType: 'DIRECT_PURCHASE',
      approvalEnabled: true,
      approverUserIds: ['u-1', 'u-2'],
      approvalThreshold: 500000n,
      qualityCheckEnabled: true,
      quarantineLocationId: 'loc-1',
      priceTolerancePct: 2,
      qtyTolerancePct: 0,
      amountTolerance: 1050n,
    });
  });

  it('keeps a purchase type not available any more while it is unchanged', async () => {
    const { service, update } = setup();
    await service.updatePurchasing(purchasing(), 'INR');
    expect(update).toHaveBeenCalled();
  });

  it('rejects changing to a purchase type not available yet', async () => {
    const { service, update } = setup();
    await expect(service.updatePurchasing(purchasing({ purchaseType: 'SELF_INVOICING' }), 'INR')).rejects.toMatchObject(
      {
        response: expect.objectContaining({
          label: 'Purchase Type Not Available',
          errors: [expect.objectContaining({ field: 'purchaseType' })],
        }),
      },
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('accepts a zero threshold, which sends every leg to approval', async () => {
    const { service, update } = setup();
    await service.updatePurchasing(purchasing({ approvalThreshold: { currency: 'INR', value: '0' } }), 'INR');
    expect(update).toHaveBeenCalledWith('enr-1', expect.objectContaining({ approvalThreshold: 0n }));
  });

  it('keeps no threshold when every leg needs approval', async () => {
    const { service, update } = setup();
    await service.updatePurchasing(purchasing({ approvalThreshold: null }), 'INR');
    expect(update).toHaveBeenCalledWith('enr-1', expect.objectContaining({ approvalThreshold: null }));
  });

  it('rejects approval without approvers', async () => {
    const { service, update } = setup();
    await expect(service.updatePurchasing(purchasing({ approverUserIds: [] }), 'INR')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Approvers Required',
        errors: [expect.objectContaining({ field: 'approverUserIds' })],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('allows no approvers while approval is off', async () => {
    const { service, update } = setup();
    await service.updatePurchasing(purchasing({ approvalEnabled: false, approverUserIds: [] }), 'INR');
    expect(update).toHaveBeenCalled();
  });

  it('rejects quality check without a quarantine location', async () => {
    const { service } = setup();
    await expect(service.updatePurchasing(purchasing({ quarantineLocationId: null }), 'INR')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Quarantine Location Required',
        errors: [expect.objectContaining({ field: 'quarantineLocationId' })],
      }),
    });
  });

  it('rejects an amount in another currency than the legal entity one', async () => {
    const { service } = setup();
    await expect(
      service.updatePurchasing(purchasing({ amountTolerance: { currency: 'USD', value: '1.00' } }), 'INR'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Wrong Currency',
        errors: [expect.objectContaining({ field: 'amountTolerance' })],
      }),
    });
  });

  it('rejects negative tolerances, one error per field', async () => {
    const { service, update } = setup();
    await expect(
      service.updatePurchasing(
        purchasing({ priceTolerancePct: -1, amountTolerance: { currency: 'INR', value: '-2.00' } }),
        'INR',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Invalid Tolerance',
        errors: [
          expect.objectContaining({ field: 'priceTolerancePct' }),
          expect.objectContaining({ field: 'amountTolerance' }),
        ],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('answers 404 for a supplier not enrolled at the site', async () => {
    const { service } = setup(false);
    await expect(service.updatePurchasing(purchasing(), 'INR')).rejects.toMatchObject({ status: 404 });
  });
});

describe('SupplierEnrollmentsDomainService purchasing reads', () => {
  it('snapshots what a leg copies from the enrollment', async () => {
    const { service } = setup();
    await expect(service.findPurchasingSnapshot('sup-1', 'site-1')).resolves.toEqual({
      enrollmentId: 'enr-1',
      isActive: true,
      isSupplierActive: false,
      purchaseType: 'DIRECT_PURCHASE',
      approvalEnabled: true,
      approvalThreshold: 500000n,
      qualityCheckEnabled: false,
      approverUserIds: ['u-1'],
      purchasingBlocked: false,
    });
  });

  it('has no snapshot where the supplier is not enrolled', async () => {
    const { service } = setup(false);
    await expect(service.findPurchasingSnapshot('sup-1', 'site-1')).resolves.toBeUndefined();
  });

  it('maps approvers by enrollment and skips the query for no enrollments', async () => {
    const { service, findApprovers } = setup();
    await expect(service.findApproverUserIds([])).resolves.toEqual(new Map());
    expect(findApprovers).not.toHaveBeenCalled();
    const approvers = await service.findApproverUserIds(['enr-1', 'enr-2', 'enr-1']);
    expect(findApprovers).toHaveBeenCalledWith(['enr-1', 'enr-2']);
    expect(approvers.get('enr-1')).toEqual(['u-1']);
    expect(approvers.get('enr-2')).toEqual([]);
  });
});

describe('SupplierEnrollmentsDomainService enrolling', () => {
  const picks = {
    supplierId: 'sup-1',
    paymentTermId: 'pt-1',
    orderEmailCommunicationId: 'c-1',
    orderPhoneCommunicationId: 'c-2',
    isActive: true,
  };

  it('enrolls with the purchasing settings the legal entity sets', async () => {
    const { service, create } = setup();
    const { supplierId: _supplierId, siteId: _siteId, ...settings } = purchasing({ purchaseType: 'STANDARD' });
    await service.create(picks, 'site-1', { settings, leCurrencyCode: 'INR' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        siteId: 'site-1',
        purchaseType: 'STANDARD',
        approverUserIds: ['u-1', 'u-2'],
        approvalThreshold: 500000n,
        amountTolerance: 1050n,
      }),
    );
  });

  it("leaves a site's own enrollment on the default purchasing", async () => {
    const { service, create } = setup();
    await service.create(picks);
    expect(create).toHaveBeenCalledWith(expect.not.objectContaining({ purchaseType: expect.anything() }));
  });

  it('rejects enrolling under a purchase type not available yet', async () => {
    const { service, create } = setup();
    const { supplierId: _supplierId, siteId: _siteId, ...settings } = purchasing({ purchaseType: 'PREPAID' });
    await expect(service.create(picks, 'site-1', { settings, leCurrencyCode: 'INR' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Purchase Type Not Available' }),
    });
    expect(create).not.toHaveBeenCalled();
  });
});

describe('SupplierEnrollmentsDomainService purchase types', () => {
  it('offers the available types with their flow steps', () => {
    const { service } = setup();
    const { options, hasMore } = service.findPurchaseTypesForSelect({});
    expect(hasMore).toBe(false);
    expect(options.map((option) => option.value)).toEqual([
      'DIRECT_PURCHASE',
      'DIRECT_RECEIPT',
      'ORDER_INVOICE_WITH_GOODS',
      'STANDARD',
      'ANNOUNCED',
    ]);
    expect(options.find((option) => option.value === 'STANDARD')).toMatchObject({
      label: 'Standard',
      additionals: { steps: ['PURCHASE_ORDER', 'GOODS_RECEIPT', 'SUPPLIER_INVOICE'], available: true },
    });
  });

  it('resolves a type not available yet when asked for by value', () => {
    const { service } = setup();
    const { options } = service.findPurchaseTypesForSelect({ values: 'SELF_INVOICING' });
    expect(options).toEqual([
      expect.objectContaining({ value: 'SELF_INVOICING', additionals: expect.objectContaining({ available: false }) }),
    ]);
  });

  it('filters by label', () => {
    const { service } = setup();
    expect(service.findPurchaseTypesForSelect({ search: 'direct' }).options.map((option) => option.value)).toEqual([
      'DIRECT_PURCHASE',
      'DIRECT_RECEIPT',
    ]);
  });
});
