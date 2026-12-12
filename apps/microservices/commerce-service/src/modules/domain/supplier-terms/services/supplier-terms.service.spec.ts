import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { SupplierPoEnrollment } from '@/db/schema';
import type {
  SupplierTermsContextRecord,
  SupplierTermsDomainRepository,
} from '../repositories/supplier-terms.repository';
import { SupplierTermsDomainService } from './supplier-terms.service';

const purchasingOrg = {
  id: 'spo-1',
  supplierId: 'sup-1',
  purchasingOrganizationId: 'po-1',
  currencyCode: 'INR',
  currencyCodes: ['INR', 'USD'],
  paymentTermId: 'pt-po',
  purchaseType: 'STANDARD',
  approvalEnabled: true,
  approverUserIds: ['u-po'],
  approvalThreshold: 100000n,
  qualityCheckEnabled: false,
  priceTolerancePct: 1,
  qtyTolerancePct: 2,
  amountTolerance: 500n,
  orderRelationshipId: null,
  orderEmailCommunicationId: 'c-po-email',
  orderPhoneCommunicationId: 'c-po-phone',
  incoterms: null,
  incotermsPlace: null,
  minOrderValue: null,
  confirmationRequired: false,
  purchasingBlocked: false,
  isActive: true,
} as unknown as SupplierPoEnrollment;

const context: SupplierTermsContextRecord = {
  supplierId: 'sup-1',
  siteId: 'site-1',
  isActive: true,
  purchasingBlocked: false,
  postingBlocked: false,
  legalEntityId: 'le-1',
  legalEntityRecordActive: true,
  legalEntityPostingBlocked: false,
  legalEntityPaymentBlocked: false,
  legalEntityBankAccountId: 'bank-le',
  quarantineLocationId: 'loc-q',
  partyTaxRegistrationId: 'gstin-1',
};

function setup(
  options: { purchasingOrg?: Partial<SupplierPoEnrollment> | null; context?: Partial<SupplierTermsContextRecord> } = {},
) {
  const findPurchasingOrgTerms = jest
    .fn()
    .mockResolvedValue(options.purchasingOrg === null ? undefined : { ...purchasingOrg, ...options.purchasingOrg });
  const findTermsContext = jest.fn().mockResolvedValue({ ...context, ...options.context });
  const repository = {
    findPurchasingOrgTerms,
    findTermsContext,
    findSupplier: jest.fn().mockResolvedValue({ id: 'sup-1', partyId: 'party-1' }),
    assertPicksUsable: jest.fn().mockResolvedValue(undefined),
    findPurchasingOrgApprovers: jest.fn().mockResolvedValue([{ id: 'spo-1', approverUserIds: ['u-po'] }]),
  } as unknown as SupplierTermsDomainRepository;
  const service = new SupplierTermsDomainService(repository, {} as never);
  return { service, findPurchasingOrgTerms, findTermsContext };
}

beforeAll(() => Logger.overrideLogger(false));

const SCOPE = { purchasingOrganizationId: 'po-1' };

describe('SupplierTermsDomainService effective terms', () => {
  it("takes the buying terms from the purchasing org record and the money data from the legal entity's", async () => {
    const { service } = setup();
    const terms = await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(terms).toMatchObject({
      supplierPoEnrollmentId: 'spo-1',
      purchasingOrganizationId: 'po-1',
      paymentTermId: 'pt-po',
      priceTolerancePct: 1,
      qtyTolerancePct: 2,
      amountTolerance: 500n,
      purchaseType: 'STANDARD',
      approvalEnabled: true,
      approverUserIds: ['u-po'],
      approvalThreshold: 100000n,
      approvalCurrencyCode: 'INR',
      quarantineLocationId: 'loc-q',
      partyTaxRegistrationId: 'gstin-1',
      preferredBankAccountId: 'bank-le',
      orderEmailCommunicationId: 'c-po-email',
      legalEntityId: 'le-1',
      hasLegalEntityRecord: true,
    });
    expect(service.purchasableProblemOf(terms)).toBeNull();
  });

  it('reads the purchasing org named, and the workspace legal entity unless the caller names one', async () => {
    const { service, findPurchasingOrgTerms, findTermsContext } = setup();
    await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(findPurchasingOrgTerms).toHaveBeenCalledWith('sup-1', 'po-1');
    expect(findTermsContext).toHaveBeenCalledWith('sup-1', 'site-1', null);
    await service.findPurchasingSnapshot('sup-1', 'site-1', {
      purchasingOrganizationId: 'po-2',
      legalEntityId: 'le-2',
    });
    expect(findPurchasingOrgTerms).toHaveBeenLastCalledWith('sup-1', 'po-2');
    expect(findTermsContext).toHaveBeenLastCalledWith('sup-1', 'site-1', 'le-2');
  });

  it('is not orderable when the supplier is not enrolled in the purchasing org', async () => {
    const { service } = setup({ purchasingOrg: null });
    const terms = await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(terms).toBeUndefined();
    expect(service.purchasableProblemOf(terms)).toBe('Not enrolled in the purchasing organization');
    await expect(service.assertPurchasable('sup-1', 'site-1', SCOPE)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Not Orderable' }),
    });
    await expect(service.findBySupplierAndSiteOrThrow('sup-1', 'site-1', SCOPE)).rejects.toThrow();
  });

  it.each([
    ['centrally', { context: { purchasingBlocked: true } }],
    ['at the purchasing org', { purchasingOrg: { purchasingBlocked: true } }],
  ])('is not orderable when blocked %s', async (_where, options) => {
    const { service } = setup(options);
    const terms = await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(terms?.purchasingBlocked).toBe(true);
    expect(service.purchasableProblemOf(terms)).toBe('Supplier blocked from purchasing');
    expect(() => service.requireActiveSnapshot(terms)).toThrow();
  });

  it('is not orderable when inactive in the purchasing org', async () => {
    const { service } = setup({ purchasingOrg: { isActive: false } });
    const terms = await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(service.purchasableProblemOf(terms)).toBe('Supplier inactive');
  });

  it("is not orderable without an active record at the site's legal entity", async () => {
    const { service } = setup({ context: { legalEntityRecordActive: null } });
    const terms = await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(terms).toMatchObject({ hasLegalEntityRecord: false, legalEntityId: 'le-1' });
    expect(service.purchasableProblemOf(terms)).toBe("Not enrolled in the site's legal entity");
    await expect(service.assertPurchasable('sup-1', 'site-1', SCOPE)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Not In Legal Entity' }),
    });
  });

  it('skips the legal entity check when the site legal entity is unknown', async () => {
    const { service } = setup({ context: { legalEntityId: null, legalEntityRecordActive: null } });
    const terms = await service.findPurchasingSnapshot('sup-1', 'site-1', SCOPE);
    expect(service.purchasableProblemOf(terms)).toBeNull();
  });

  it('returns the approvers of each purchasing org record keyed by its id', async () => {
    const { service } = setup();
    const approvers = await service.findApproverUserIds(['spo-1', 'spo-1']);
    expect(approvers).toEqual(new Map([['spo-1', ['u-po']]]));
  });
});

describe('SupplierTermsDomainService purchase types', () => {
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
      'SELF_INVOICING',
    ]);
    expect(options.find((option) => option.value === 'STANDARD')).toMatchObject({
      label: 'Standard',
      additionals: { steps: ['PURCHASE_ORDER', 'GOODS_RECEIPT', 'SUPPLIER_INVOICE'], available: true },
    });
  });

  it('resolves a type not available yet when asked for by value', () => {
    const { service } = setup();
    const { options } = service.findPurchaseTypesForSelect({ values: 'PREPAID' });
    expect(options).toEqual([
      expect.objectContaining({ value: 'PREPAID', additionals: expect.objectContaining({ available: false }) }),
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
