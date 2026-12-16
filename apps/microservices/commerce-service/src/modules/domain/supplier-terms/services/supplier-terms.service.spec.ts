import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type {
  SupplierOrderCommunicationRecord,
  SupplierOrderingPool,
  SupplierOrderingPoolIds,
  SupplierPurchasingOrgTerms,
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
  orderRelationshipId: 'rel-ann',
  orderPersonPartyId: 'person-ann',
  orderContactName: 'Ann Lee',
  orderEmailCommunicationId: 'c-po-email',
  orderEmail: 'orders@acme.test',
  orderPhoneCommunicationId: 'c-po-phone',
  orderPhone: '+1 555 0100',
  orderAddressId: 'addr-1',
  orderAddress: '1 Main St, Springfield, IL 62701, US',
  incoterms: null,
  incotermsPlace: null,
  minOrderValue: null,
  confirmationRequired: false,
  purchasingBlocked: false,
  isActive: true,
} as unknown as SupplierPurchasingOrgTerms;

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

const communications: Record<string, SupplierOrderCommunicationRecord> = {
  'c-company-email': {
    partyId: 'party-1',
    channel: 'EMAIL',
    value: 'sales@acme.test',
    isActive: true,
    isOwnerActiveContact: false,
  },
  'c-company-phone': {
    partyId: 'party-1',
    channel: 'PHONE',
    value: '+1 555 0100',
    isActive: true,
    isOwnerActiveContact: false,
  },
  'c-ann-email': {
    partyId: 'person-ann',
    channel: 'EMAIL',
    value: 'ann@acme.test',
    isActive: true,
    isOwnerActiveContact: true,
  },
  'c-bob-email': {
    partyId: 'person-bob',
    channel: 'EMAIL',
    value: 'bob@acme.test',
    isActive: true,
    isOwnerActiveContact: true,
  },
  'c-old-email': {
    partyId: 'party-1',
    channel: 'EMAIL',
    value: 'old@acme.test',
    isActive: false,
    isOwnerActiveContact: false,
  },
  'c-other-email': {
    partyId: 'party-9',
    channel: 'EMAIL',
    value: 'x@other.test',
    isActive: true,
    isOwnerActiveContact: false,
  },
};

const contacts: Record<string, NonNullable<SupplierOrderingPool['contact']>> = {
  'person-ann': { relationshipId: 'rel-ann', isActive: true, personName: 'Ann Lee' },
  'person-gone': { relationshipId: 'rel-gone', isActive: false, personName: 'Gone Away' },
};

const addresses: Record<string, NonNullable<SupplierOrderingPool['address']>> = {
  'addr-1': {
    partyId: 'party-1',
    isActive: true,
    address: { countryCode: 'US', line1: '1 Main St', city: 'Springfield', region: 'IL', postalCode: '62701' },
  },
  'addr-old': {
    partyId: 'party-1',
    isActive: false,
    address: { countryCode: 'US', line1: 'Old Rd', city: 'Springfield' },
  },
  'addr-other': { partyId: 'party-9', isActive: true, address: { countryCode: 'US', line1: 'Elsewhere' } },
};

function setup(
  options: {
    purchasingOrg?: Partial<SupplierPurchasingOrgTerms> | null;
    context?: Partial<SupplierTermsContextRecord>;
  } = {},
) {
  const findPurchasingOrgTerms = jest
    .fn()
    .mockResolvedValue(options.purchasingOrg === null ? undefined : { ...purchasingOrg, ...options.purchasingOrg });
  const findTermsContext = jest.fn().mockResolvedValue({ ...context, ...options.context });
  const repository = {
    findPurchasingOrgTerms,
    findTermsContext,
    findSupplier: jest.fn().mockResolvedValue({ id: 'sup-1', partyId: 'party-1' }),
    findOrderingPool: jest.fn(
      async (supplierId: string, ids: SupplierOrderingPoolIds): Promise<SupplierOrderingPool | undefined> =>
        supplierId === 'sup-1'
          ? {
              supplierPartyId: 'party-1',
              contact: (ids.personPartyId && contacts[ids.personPartyId]) || null,
              email: (ids.emailCommunicationId && communications[ids.emailCommunicationId]) || null,
              phone: (ids.phoneCommunicationId && communications[ids.phoneCommunicationId]) || null,
              address: (ids.addressId && addresses[ids.addressId]) || null,
              paymentTerm: ids.paymentTermId ? { isPublished: true } : null,
            }
          : undefined,
    ),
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
      orderPersonId: 'person-ann',
      orderContactName: 'Ann Lee',
      orderEmailCommunicationId: 'c-po-email',
      orderEmail: 'orders@acme.test',
      orderPhone: '+1 555 0100',
      orderAddressId: 'addr-1',
      orderAddress: '1 Main St, Springfield, IL 62701, US',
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

const rejected = (field: string) => ({
  response: expect.objectContaining({ errors: [expect.objectContaining({ field })] }),
});

describe('SupplierTermsDomainService ordering picks', () => {
  it("stores a purchasing org record's picks with their owners, the person's email owned by the person", async () => {
    const { service } = setup();
    await expect(
      service.resolveEnrollmentPicks('sup-1', {
        paymentTermId: 'pt-po',
        orderPersonId: 'person-ann',
        orderEmailCommunicationId: 'c-ann-email',
        orderPhoneCommunicationId: 'c-company-phone',
        orderAddressId: 'addr-1',
      }),
    ).resolves.toEqual({
      supplierPartyId: 'party-1',
      orderAddressId: 'addr-1',
      orderRelationshipId: 'rel-ann',
      orderPersonPartyId: 'person-ann',
      orderEmailCommunicationId: 'c-ann-email',
      orderEmailPartyId: 'person-ann',
      orderPhoneCommunicationId: 'c-company-phone',
      orderPhonePartyId: 'party-1',
    });
  });

  it('clears the picks a purchasing org record leaves out', async () => {
    const { service } = setup();
    await expect(service.resolveEnrollmentPicks('sup-1', { paymentTermId: 'pt-po' })).resolves.toMatchObject({
      supplierPartyId: 'party-1',
      orderRelationshipId: null,
      orderPersonPartyId: null,
      orderEmailCommunicationId: null,
      orderEmailPartyId: null,
      orderAddressId: null,
    });
  });

  it.each([
    ['a person who is not a contact', { orderPersonId: 'person-bob' }, 'orderPersonId'],
    ['an inactive contact', { orderPersonId: 'person-gone' }, 'orderPersonId'],
    [
      "another contact's email",
      { orderPersonId: 'person-ann', orderEmailCommunicationId: 'c-bob-email' },
      'orderEmailCommunicationId',
    ],
    [
      "a contact's email with no order person",
      { orderPersonId: null, orderEmailCommunicationId: 'c-ann-email' },
      'orderEmailCommunicationId',
    ],
    ['an inactive email', { orderEmailCommunicationId: 'c-old-email' }, 'orderEmailCommunicationId'],
    ["another company's email", { orderEmailCommunicationId: 'c-other-email' }, 'orderEmailCommunicationId'],
    ['a phone as the email', { orderEmailCommunicationId: 'c-company-phone' }, 'orderEmailCommunicationId'],
    ['an email as the phone', { orderPhoneCommunicationId: 'c-company-email' }, 'orderPhoneCommunicationId'],
    ['an inactive address', { orderAddressId: 'addr-old' }, 'orderAddressId'],
    ["another company's address", { orderAddressId: 'addr-other' }, 'orderAddressId'],
  ])('refuses %s', async (_case, picks, field) => {
    const { service } = setup();
    await expect(service.resolveEnrollmentPicks('sup-1', { paymentTermId: 'pt-po', ...picks })).rejects.toMatchObject(
      rejected(field),
    );
  });

  it("leaves out what a PO change leaves out, taking any active contact's email when no person is named", async () => {
    const { service } = setup();
    await expect(
      service.resolveOrderingPicks('sup-1', { orderEmailCommunicationId: 'c-bob-email', orderAddressId: null }),
    ).resolves.toEqual({
      supplierPartyId: 'party-1',
      email: { communicationId: 'c-bob-email', partyId: 'person-bob', value: 'bob@acme.test' },
      address: null,
    });
  });
});

describe('SupplierTermsDomainService purchase types', () => {
  it('offers the available types with their flow steps', () => {
    const { service } = setup();
    const { options, hasMore } = service.findPurchaseTypesForSelect({}, false);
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

  it('offers an internal supplier only a stock transfer', () => {
    const { service } = setup();
    expect(service.findPurchaseTypesForSelect({}, true).options.map((option) => option.value)).toEqual([
      'STOCK_TRANSFER',
    ]);
  });

  it('resolves a type not available yet when asked for by value', () => {
    const { service } = setup();
    const { options } = service.findPurchaseTypesForSelect({ values: 'PREPAID' }, false);
    expect(options).toEqual([
      expect.objectContaining({ value: 'PREPAID', additionals: expect.objectContaining({ available: false }) }),
    ]);
  });

  it('filters by label', () => {
    const { service } = setup();
    expect(
      service.findPurchaseTypesForSelect({ search: 'direct' }, false).options.map((option) => option.value),
    ).toEqual(['DIRECT_PURCHASE', 'DIRECT_RECEIPT']);
  });
});
