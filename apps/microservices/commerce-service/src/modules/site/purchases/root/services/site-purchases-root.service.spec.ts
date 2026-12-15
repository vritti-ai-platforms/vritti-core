import 'reflect-metadata';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Logger } from '@nestjs/common';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchaseStatusValues } from '@/db/schema';
import { SitePurchasesService } from './site-purchases-root.service';

beforeAll(() => Logger.overrideLogger(false));

const headers = { siteId: 'site-a', purchasingOrgIds: 'po-1,po-2' } as NatsHeaders;

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202612-0001',
    status: PurchaseStatusValues.OPEN,
    siteId: 'site-a',
    purchasingOrganizationId: 'po-1',
    quotationsRequired: false,
    receivingClosedAt: null,
    ...overrides,
  }) as PurchaseRow;

// The service over the real domain rules, with its writes and the repository reads stubbed
function setup(found: PurchaseRow, hasAllocations = false) {
  const purchasesService = new PurchasesDomainService({} as never);
  const create = jest
    .spyOn(purchasesService, 'create')
    .mockResolvedValue({ id: 'pur-new', purchaseNumber: 'PUR-202612-0002' } as never);
  const cancel = jest.spyOn(purchasesService, 'cancel').mockResolvedValue(undefined);
  const purchasesRepository = {
    findDetailOrThrow: jest.fn().mockResolvedValue(found),
    hasAllocations: jest.fn().mockResolvedValue(hasAllocations),
  };
  const purchasingOrgPurchasesService = {
    findBlockers: jest
      .fn()
      .mockResolvedValue({ enableQuotations: null, release: null, close: null, cancel: null, delete: null }),
  };
  const service = new SitePurchasesService(
    purchasesService,
    purchasesRepository as never,
    purchasingOrgPurchasesService as never,
  );
  return { service, create, cancel };
}

describe('SitePurchasesService.create', () => {
  it('raises a purchase for the site in a purchasing organization serving it, answering its id and number', async () => {
    const { service, create } = setup(purchase());
    const response = await service.create({ purchasingOrganizationId: 'po-2', notes: 'Weekly top-up' }, headers);
    expect(create).toHaveBeenCalledWith(
      { quotationsRequired: false, notes: 'Weekly top-up' },
      { siteId: 'site-a', purchasingOrganizationId: 'po-2' },
    );
    expect(response.data).toEqual({ id: 'pur-new', purchaseNumber: 'PUR-202612-0002' });
  });

  it('refuses a purchasing organization that does not serve the site (400)', async () => {
    const { service, create } = setup(purchase());
    await expect(service.create({ purchasingOrganizationId: 'po-9' }, headers)).rejects.toMatchObject({
      status: 400,
      response: { errors: [{ field: 'purchasingOrganizationId' }] },
    });
    expect(create).not.toHaveBeenCalled();
  });
});

describe('SitePurchasesService.cancel', () => {
  it('cancels an open purchase the site raised while nothing of it is allocated', async () => {
    const { service, cancel } = setup(purchase());
    await service.cancel({ id: 'pur-1', reason: 'Not needed' }, 'site-a');
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }), 'Not needed', expect.any(Object));
  });

  it('refuses once an item is allocated (409)', async () => {
    const { service, cancel } = setup(purchase(), true);
    await expect(service.cancel({ id: 'pur-1', reason: 'Not needed' }, 'site-a')).rejects.toMatchObject({
      status: 409,
      response: { label: 'Cannot Cancel Purchase' },
    });
    expect(cancel).not.toHaveBeenCalled();
  });

  it('refuses a purchase the site did not raise (403)', async () => {
    const { service, cancel } = setup(purchase({ siteId: null }));
    await expect(service.cancel({ id: 'pur-1', reason: 'Not needed' }, 'site-a')).rejects.toMatchObject({
      status: 403,
    });
    expect(cancel).not.toHaveBeenCalled();
  });
});

describe('SitePurchasesService.findActions', () => {
  it("offers nothing on the purchasing organization's purchase", async () => {
    const { service } = setup(purchase({ siteId: null }));
    const actions = await service.findActions('pur-1', 'site-a');
    expect(actions.availableActions).toEqual([]);
  });

  it('offers notes, items and cancel on an open purchase the site raised with nothing allocated', async () => {
    const { service } = setup(purchase());
    const actions = await service.findActions('pur-1', 'site-a');
    expect(actions.availableActions).toEqual(['CHANGE_NOTES', 'EDIT_ITEMS', 'CANCEL']);
    expect(actions.blockers.cancel).toBeNull();
  });
});
