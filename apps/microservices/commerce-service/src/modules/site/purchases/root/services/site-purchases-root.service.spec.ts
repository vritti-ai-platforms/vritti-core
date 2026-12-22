import 'reflect-metadata';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Logger } from '@nestjs/common';
import { purchaseActivitySubject } from '@vritti/commerce-activities';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchaseApprovalStatusValues, PurchaseStatusValues } from '@/db/schema';
import { SitePurchasesService } from './site-purchases-root.service';

beforeAll(() => Logger.overrideLogger(false));

const headers = { siteId: 'site-a', purchasingOrgIds: 'po-1,po-2', userId: 'user-1' } as NatsHeaders;

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202612-0001',
    status: PurchaseStatusValues.OPEN,
    approvalStatus: PurchaseApprovalStatusValues.DRAFT,
    itemCount: 2,
    siteId: 'site-a',
    purchasingOrganizationId: 'po-1',
    quotationsRequired: false,
    receivingClosedAt: null,
    ...overrides,
  }) as PurchaseRow;

// The service over the real domain rules, with its writes and the repository reads stubbed
function setup(found: PurchaseRow) {
  const purchasesService = new PurchasesDomainService({} as never);
  const create = jest
    .spyOn(purchasesService, 'create')
    .mockResolvedValue({ id: 'pur-new', purchaseNumber: 'PUR-202612-0002' } as never);
  const cancel = jest.spyOn(purchasesService, 'cancel').mockResolvedValue(undefined);
  const submit = jest.spyOn(purchasesService, 'submit').mockResolvedValue({ success: true, message: 'Submitted' });
  const withdraw = jest.spyOn(purchasesService, 'withdraw').mockResolvedValue({ success: true, message: 'Withdrawn' });
  const purchasesRepository = { findDetailOrThrow: jest.fn().mockResolvedValue(found) };
  const purchasingOrgPurchasesService = {};
  const database = { runInTransaction: (fn: () => Promise<unknown>) => fn() };
  const recordPurchase = jest.fn();
  const service = new SitePurchasesService(
    database as never,
    purchasesService,
    purchasesRepository as never,
    purchasingOrgPurchasesService as never,
    { record: recordPurchase } as never,
  );
  return { service, create, cancel, submit, withdraw, recordPurchase };
}

describe('SitePurchasesService.create', () => {
  it('raises a purchase for the site in a purchasing organization serving it, answering its id and number', async () => {
    const { service, create, recordPurchase } = setup(purchase());
    const response = await service.create({ purchasingOrganizationId: 'po-2', notes: 'Weekly top-up' }, headers);
    expect(create).toHaveBeenCalledWith(
      { quotationsRequired: false, notes: 'Weekly top-up' },
      { siteId: 'site-a', purchasingOrganizationId: 'po-2' },
    );
    expect(recordPurchase).toHaveBeenCalledWith(purchaseActivitySubject('pur-new'), {
      action: 'purchase.created',
      params: {},
    });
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
  it('cancels a draft the site raised', async () => {
    const { service, cancel, recordPurchase } = setup(purchase());
    await service.cancel({ id: 'pur-1', reason: 'Not needed' }, headers);
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }), 'Not needed', expect.any(Object));
    expect(recordPurchase).toHaveBeenCalledWith(purchaseActivitySubject('pur-1'), {
      action: 'purchase.cancelled',
      params: { reason: 'Not needed' },
    });
  });

  it.each([
    PurchaseApprovalStatusValues.SUBMITTED,
    PurchaseApprovalStatusValues.APPROVED,
  ])('refuses a %s purchase (409)', async (approvalStatus) => {
    const { service, cancel } = setup(purchase({ approvalStatus }));
    await expect(service.cancel({ id: 'pur-1', reason: 'Not needed' }, headers)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Cannot Cancel Purchase' },
    });
    expect(cancel).not.toHaveBeenCalled();
  });

  it('refuses a purchase the site did not raise (403)', async () => {
    const { service, cancel } = setup(purchase({ siteId: null }));
    await expect(service.cancel({ id: 'pur-1', reason: 'Not needed' }, headers)).rejects.toMatchObject({
      status: 403,
    });
    expect(cancel).not.toHaveBeenCalled();
  });
});

describe('SitePurchasesService.submit and withdraw', () => {
  it('submits a draft or rejected purchase holding items, as the user', async () => {
    for (const approvalStatus of [PurchaseApprovalStatusValues.DRAFT, PurchaseApprovalStatusValues.REJECTED]) {
      const { service, submit, recordPurchase } = setup(purchase({ approvalStatus }));
      await service.submit({ id: 'pur-1' }, headers);
      expect(submit).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }));
      expect(recordPurchase).toHaveBeenCalledWith(purchaseActivitySubject('pur-1'), {
        action: 'purchase.submitted',
        params: {},
      });
    }
  });

  it('refuses submitting an empty or already submitted purchase (409)', async () => {
    for (const found of [
      purchase({ itemCount: 0 }),
      purchase({ approvalStatus: PurchaseApprovalStatusValues.SUBMITTED }),
    ]) {
      const { service, submit } = setup(found);
      await expect(service.submit({ id: 'pur-1' }, headers)).rejects.toMatchObject({
        status: 409,
        response: { label: 'Cannot Submit Purchase' },
      });
      expect(submit).not.toHaveBeenCalled();
    }
  });

  it('withdraws only a submitted purchase', async () => {
    const submitted = setup(purchase({ approvalStatus: PurchaseApprovalStatusValues.SUBMITTED }));
    await submitted.service.withdraw({ id: 'pur-1' }, headers);
    expect(submitted.withdraw).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }));

    const approved = setup(purchase({ approvalStatus: PurchaseApprovalStatusValues.APPROVED }));
    await expect(approved.service.withdraw({ id: 'pur-1' }, headers)).rejects.toMatchObject({ status: 409 });
    expect(approved.withdraw).not.toHaveBeenCalled();
  });
});

describe('SitePurchasesService.findActions', () => {
  it("offers nothing on the purchasing organization's purchase", async () => {
    const { service } = setup(purchase({ siteId: null }));
    const actions = await service.findActions('pur-1', 'site-a');
    expect(actions.availableActions).toEqual([]);
  });

  it('offers notes, items, submit and cancel on a draft the site raised', async () => {
    const { service } = setup(purchase());
    const actions = await service.findActions('pur-1', 'site-a');
    expect(actions.availableActions).toEqual(['CHANGE_NOTES', 'EDIT_ITEMS', 'SUBMIT', 'CANCEL']);
    expect(actions.blockers.cancel).toBeNull();
  });

  it('offers nothing once the purchase is approved', async () => {
    const { service } = setup(purchase({ approvalStatus: PurchaseApprovalStatusValues.APPROVED }));
    const actions = await service.findActions('pur-1', 'site-a');
    expect(actions.availableActions).toEqual([]);
  });
});
