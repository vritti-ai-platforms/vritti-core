import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import {
  type PurchaseBlockers,
  type PurchaseFulfilmentFacts,
  type PurchaseRow,
  PurchasesDomainRepository,
} from '../repositories/purchases.repository';
import { PurchasesDomainService } from './purchases.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202611-0001',
    status: 'OPEN',
    approvalStatus: 'APPROVED',
    quotationsRequired: false,
    minQuotations: 1,
    receivingClosedAt: null,
    itemCount: 2,
    ...overrides,
  }) as PurchaseRow;

const facts = (overrides: Partial<PurchaseFulfilmentFacts> = {}): PurchaseFulfilmentFacts => ({
  itemCount: 2,
  everScheduled: false,
  otherGroupsLineCount: 0,
  unallocated: 0,
  releasedCount: 0,
  unreleasedCount: 2,
  toOrder: 0,
  onDraft: 0,
  openOnOrder: 0,
  received: 0,
  invoiced: 0,
  toInvoice: 0,
  inTransit: 0,
  hasDraftReceiptOrInvoice: false,
  ...overrides,
});

const done = facts({ releasedCount: 2, unreleasedCount: 0, received: 10, invoiced: 10 });

const free: PurchaseBlockers = {
  enableQuotations: null,
  submit: null,
  withdraw: null,
  approve: null,
  reject: null,
  release: null,
  close: null,
  cancel: null,
  delete: null,
};

function setup() {
  const update = jest.fn();
  const deleteRecord = jest.fn().mockResolvedValue({});
  const changeApproval = jest.fn();
  const service = new PurchasesDomainService({
    update,
    delete: deleteRecord,
    changeApproval,
    transaction: (fn: () => Promise<unknown>) => fn(),
    assertOpen: PurchasesDomainRepository.prototype.assertOpen,
    notApprovedDetail: PurchasesDomainRepository.prototype.notApprovedDetail,
  } as unknown as PurchasesDomainRepository);
  return { service, update, deleteRecord, changeApproval };
}

describe('PurchasesDomainService lifecycle', () => {
  it('changes the notes of an open or closed purchase and answers 409 once it is cancelled', async () => {
    const { service, update } = setup();
    await service.changeNotes(purchase({ status: 'CLOSED', receivingClosedAt: new Date() }), null);
    expect(update).toHaveBeenCalledWith('pur-1', { notes: null });
    await expect(service.changeNotes(purchase({ status: 'CANCELLED' }), 'x')).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires quotations at the given minimum, unless a blocker says why not', async () => {
    const { service, update } = setup();
    await expect(
      service.enableQuotations(purchase(), 2, { ...free, enableQuotations: '1 item already released' }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Cannot Enable Quotations' }) });
    await service.enableQuotations(purchase(), 2, free);
    expect(update).toHaveBeenCalledWith('pur-1', { quotationsRequired: true, minQuotations: 2 });
  });

  it('drops the requirement, and refuses a purchase that does not require quotations', async () => {
    const { service, update } = setup();
    await expect(service.disableQuotations(purchase())).rejects.toBeInstanceOf(ConflictException);
    await service.disableQuotations(purchase({ quotationsRequired: true, minQuotations: 3 }));
    expect(update).toHaveBeenCalledWith('pur-1', { quotationsRequired: false });
  });

  it('raises the minimum freely but needs a reason to lower it', async () => {
    const { service, update } = setup();
    const required = purchase({ quotationsRequired: true, minQuotations: 2 });
    await expect(service.changeMinQuotations(required, { id: 'pur-1', minQuotations: 2 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Minimum Unchanged' }),
    });
    await expect(service.changeMinQuotations(required, { id: 'pur-1', minQuotations: 1 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Reason Required' }),
    });
    await service.changeMinQuotations(required, { id: 'pur-1', minQuotations: 3 });
    expect(update).toHaveBeenCalledWith('pur-1', { minQuotations: 3 });
    await service.changeMinQuotations(required, { id: 'pur-1', minQuotations: 1, reason: 'Two suppliers only' });
    expect(update).toHaveBeenCalledWith('pur-1', { minQuotations: 1 });
  });

  it('cancels only when nothing blocks it', async () => {
    const { service, update } = setup();
    await expect(service.cancel(purchase(), 'x', { ...free, cancel: 'Goods are received' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Cancel Purchase', detail: 'Goods are received' }),
    });
    await service.cancel(purchase(), 'No longer needed', free);
    expect(update).toHaveBeenCalledWith(
      'pur-1',
      expect.objectContaining({ status: 'CANCELLED', cancelReason: 'No longer needed' }),
    );
  });

  it('closes for receiving with its reason only when nothing blocks it', async () => {
    const { service, update } = setup();
    await expect(service.close(purchase(), null, { ...free, close: 'Nothing is received' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Close Purchase' }),
    });
    await service.close(purchase(), 'Short supply', free);
    expect(update).toHaveBeenCalledWith('pur-1', {
      status: 'CLOSED',
      receivingClosedAt: expect.any(Date),
      closeReason: 'Short supply',
    });
  });

  it('deletes only when nothing is released', async () => {
    const { service, deleteRecord } = setup();
    await expect(service.delete(purchase(), { ...free, delete: 'Items are released' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await service.delete(purchase(), free);
    expect(deleteRecord).toHaveBeenCalledWith('pur-1', expect.anything());
  });
});

describe('PurchasesDomainService.completeIfDone', () => {
  it('completes once something is received and nothing is left to allocate, order, receive or invoice', async () => {
    const { service, update } = setup();
    await expect(service.completeIfDone(purchase(), done)).resolves.toBe(true);
    expect(update).toHaveBeenCalledWith('pur-1', expect.objectContaining({ status: 'COMPLETED' }));
  });

  it.each([
    ['nothing received', { received: 0, invoiced: 0 }],
    ['quantity still to allocate', { unallocated: 5 }],
    ['quantity still to put on a PO', { toOrder: 5 }],
    ['quantity on a draft PO', { onDraft: 5 }],
    ['quantity open on a sent PO', { openOnOrder: 5 }],
    ['goods on their way', { inTransit: 5 }],
    ['received goods not invoiced', { toInvoice: 5 }],
    ['a draft receipt or invoice', { hasDraftReceiptOrInvoice: true }],
  ])('does not complete with %s', async (_, overrides) => {
    const { service, update } = setup();
    await expect(service.completeIfDone(purchase(), { ...done, ...overrides })).resolves.toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it('ignores what is unallocated or unordered once the purchase is closed for receiving', async () => {
    const { service } = setup();
    const closed = purchase({ status: 'CLOSED', receivingClosedAt: new Date() });
    await expect(service.completeIfDone(closed, { ...done, unallocated: 5, toOrder: 3 })).resolves.toBe(true);
    await expect(service.completeIfDone(closed, { ...done, toInvoice: 3 })).resolves.toBe(false);
  });

  it('leaves a purchase that is not open alone', async () => {
    const { service } = setup();
    await expect(service.completeIfDone(purchase({ status: 'CANCELLED' }), done)).resolves.toBe(false);
  });
});
describe('PurchasesDomainService.blockersOf', () => {
  it("blocks cancel, close and delete while other purchasing groups' lines are on it", () => {
    const { service } = setup();
    const blockers = service.blockersOf(purchase(), facts({ otherGroupsLineCount: 1, received: 4 }));
    const reason = 'Other purchasing groups buy 1 line on it; only a buyer for all of them can do this.';
    expect(blockers).toMatchObject({ cancel: reason, close: reason, delete: reason });
  });

  const { service } = setup();

  it('lets a purchase nothing of which is released be deleted and cancelled but not closed', () => {
    const blockers = service.blockersOf(purchase(), facts());
    expect(blockers.delete).toBeNull();
    expect(blockers.cancel).toBeNull();
    expect(blockers.release).toBeNull();
    expect(blockers.close).toMatch(/Nothing is received/);
  });

  it('blocks delete once an item is released and release once every item is', () => {
    const blockers = service.blockersOf(purchase(), facts({ releasedCount: 2, unreleasedCount: 0 }));
    expect(blockers.delete).toMatch(/released for ordering/);
    expect(blockers.release).toMatch(/Every item is released/);
    expect(blockers.cancel).toBeNull();
  });

  it('turns cancel into close once goods are received or invoiced', () => {
    const blockers = service.blockersOf(purchase(), facts({ releasedCount: 2, received: 4 }));
    expect(blockers.cancel).toMatch(/Goods are received or invoiced/);
    expect(blockers.close).toBeNull();
  });

  it('blocks cancel and close while goods are on their way or a draft receipt or invoice is open', () => {
    const onTheWay = service.blockersOf(purchase(), facts({ inTransit: 3 }));
    expect(onTheWay.cancel).toMatch(/A delivery is on its way/);
    const received = service.blockersOf(purchase(), facts({ received: 4, inTransit: 3 }));
    expect(received.close).toMatch(/A delivery is on its way/);
    const draft = service.blockersOf(purchase(), facts({ received: 4, hasDraftReceiptOrInvoice: true }));
    expect(draft.close).toMatch(/draft goods receipt or supplier invoice/);
  });

  it('blocks everything once the purchase is closed for receiving, and offers only notes', () => {
    const closed = purchase({ status: 'CLOSED', receivingClosedAt: new Date() });
    const blockers = service.blockersOf(closed, facts({ received: 4 }));
    const { submit, withdraw, approve, reject, ...buying } = blockers;
    expect(Object.values(buying).every((blocker) => blocker?.includes('closed for receiving'))).toBe(true);
    expect([submit, withdraw, approve, reject].every((blocker) => blocker?.includes('approved already'))).toBe(true);
    expect(service.availableActions(closed, blockers)).toEqual(['CHANGE_NOTES']);
  });

  it('completes a closed purchase once what it received is invoiced', async () => {
    const { service, update } = setup();
    const closed = purchase({ status: 'CLOSED', receivingClosedAt: new Date() });
    await expect(service.completeIfDone(closed, facts({ received: 4, invoiced: 4 }))).resolves.toBe(true);
    expect(update).toHaveBeenCalledWith('pur-1', { status: 'COMPLETED', completedAt: expect.any(Date) });
  });

  it('blocks everything once the purchase is cancelled, and offers no actions', () => {
    const cancelled = purchase({ status: 'CANCELLED' });
    const blockers = service.blockersOf(cancelled, facts());
    expect(Object.values(blockers).every((blocker) => blocker?.includes('cancelled'))).toBe(true);
    expect(service.availableActions(cancelled, blockers)).toEqual([]);
  });

  it('always offers notes, items and allocations while open, and the rest only unblocked', () => {
    expect(service.availableActions(purchase(), { ...free, close: 'x', delete: 'y' })).toEqual([
      'CHANGE_NOTES',
      'EDIT_ITEMS',
      'EDIT_ALLOCATIONS',
      'ENABLE_QUOTATIONS',
      'RELEASE_ITEMS',
      'CANCEL',
    ]);
  });

  it('offers requesting, changing the minimum and dropping quotations only while the purchase requires them', () => {
    const required = service.availableActions(purchase({ quotationsRequired: true }), {
      ...free,
      enableQuotations: 'Quotations are already required.',
    });
    expect(required).toEqual(
      expect.arrayContaining(['REQUEST_QUOTATION', 'CHANGE_MIN_QUOTATIONS', 'DISABLE_QUOTATIONS']),
    );
    expect(required).not.toContain('ENABLE_QUOTATIONS');
    expect(service.availableActions(purchase(), free)).not.toContain('DISABLE_QUOTATIONS');
  });

  it('lets quotations be required only before any item is released', () => {
    expect(service.blockersOf(purchase(), facts()).enableQuotations).toBeNull();
    expect(service.blockersOf(purchase(), facts({ releasedCount: 1 })).enableQuotations).toMatch(
      /1 item already released/,
    );
    expect(service.blockersOf(purchase({ quotationsRequired: true }), facts()).enableQuotations).toBe(
      'Quotations are already required.',
    );
  });
});

describe('PurchasesDomainService — a site on a purchase', () => {
  const { service } = setup();
  const raisedHere = (overrides: Partial<PurchaseRow> = {}) =>
    purchase({ siteId: 'site-a', approvalStatus: 'DRAFT', ...overrides });

  it('changes notes and items, submits and cancels a draft it raised', () => {
    const blockers = service.siteBlockersOf(raisedHere(), 'site-a');
    expect(blockers.cancel).toBeNull();
    expect(blockers.submit).toBeNull();
    expect(service.siteAvailableActions(raisedHere(), 'site-a', blockers)).toEqual([
      'CHANGE_NOTES',
      'EDIT_ITEMS',
      'SUBMIT',
      'CANCEL',
    ]);
  });

  it('does the same with a rejected purchase, to change and submit it again', () => {
    const rejected = raisedHere({ approvalStatus: 'REJECTED' });
    const blockers = service.siteBlockersOf(rejected, 'site-a');
    expect(service.siteAvailableActions(rejected, 'site-a', blockers)).toEqual([
      'CHANGE_NOTES',
      'EDIT_ITEMS',
      'SUBMIT',
      'CANCEL',
    ]);
  });

  it('submits only a purchase holding an item', () => {
    const empty = raisedHere({ itemCount: 0 });
    const blockers = service.siteBlockersOf(empty, 'site-a');
    expect(blockers.submit).toBe('Add an item before submitting it.');
    expect(service.siteAvailableActions(empty, 'site-a', blockers)).not.toContain('SUBMIT');
  });

  it('only withdraws a submitted purchase, changing nothing else', () => {
    const submitted = raisedHere({ approvalStatus: 'SUBMITTED' });
    const blockers = service.siteBlockersOf(submitted, 'site-a');
    expect(blockers.withdraw).toBeNull();
    expect(blockers.cancel).toMatch(/withdraw it to change it/);
    expect(service.siteAvailableActions(submitted, 'site-a', blockers)).toEqual(['WITHDRAW']);
    expect(() => service.assertSiteEditable(submitted, 'Cannot Change Items')).toThrow(ConflictException);
  });

  it('has no action left on an approved purchase it raised', () => {
    const approved = raisedHere({ approvalStatus: 'APPROVED' });
    const blockers = service.siteBlockersOf(approved, 'site-a');
    expect(service.siteAvailableActions(approved, 'site-a', blockers)).toEqual([]);
    expect(blockers.cancel).toMatch(/only the purchasing organization changes it now/);
    expect(() => service.assertSiteEditable(approved, 'Cannot Change Items')).toThrow(ConflictException);
  });

  it('leaves approving, rejecting, quotations, releasing, closing and deleting to the purchasing organization', () => {
    const blockers = service.siteBlockersOf(raisedHere(), 'site-a');
    for (const action of ['approve', 'reject', 'enableQuotations', 'release', 'close', 'delete'] as const) {
      expect(blockers[action]).toEqual(expect.any(String));
    }
  });

  it("has no action on the purchasing organization's purchase holding its items", () => {
    const purchasingOrgs = purchase({ siteId: null });
    const blockers = service.siteBlockersOf(purchasingOrgs, 'site-a');
    expect(Object.values(blockers).every((blocker) => blocker !== null)).toBe(true);
    expect(service.siteAvailableActions(purchasingOrgs, 'site-a', blockers)).toEqual([]);
  });

  it('refuses acting on a purchase another site or the purchasing organization raised (403)', () => {
    expect(() => service.assertRaisedBySite(purchase({ siteId: 'site-b' }), 'site-a')).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(() => service.assertRaisedBySite(raisedHere(), 'site-a')).not.toThrow();
  });
});

describe('PurchasesDomainService — approving a site purchase', () => {
  const sitePurchase = (approvalStatus: PurchaseRow['approvalStatus']) =>
    purchase({ siteId: 'site-a', approvalStatus });

  it.each([
    'DRAFT',
    'SUBMITTED',
    'REJECTED',
  ] as const)('lets the purchasing organization change the items of a %s purchase and approve it, but not buy it', (approvalStatus) => {
    const { service } = setup();
    const blockers = service.blockersOf(sitePurchase(approvalStatus), facts());
    expect(blockers.approve).toBeNull();
    expect(blockers.release).toMatch(/approve it before buying/);
    expect(blockers.enableQuotations).toMatch(/approve it before buying/);
    expect(blockers.cancel).toMatch(/Its site cancels it/);
    const actions = service.availableActions(sitePurchase(approvalStatus), blockers);
    expect(actions).toEqual(expect.arrayContaining(['CHANGE_NOTES', 'EDIT_ITEMS', 'APPROVE']));
    expect(actions).not.toContain('EDIT_ALLOCATIONS');
    expect(actions).not.toContain('RELEASE_ITEMS');
  });

  it('rejects only a submitted purchase', () => {
    const { service } = setup();
    expect(service.blockersOf(sitePurchase('SUBMITTED'), facts()).reject).toBeNull();
    expect(service.blockersOf(sitePurchase('DRAFT'), facts()).reject).toMatch(/not submitted/);
    expect(
      service.availableActions(sitePurchase('DRAFT'), service.blockersOf(sitePurchase('DRAFT'), facts())),
    ).not.toContain('REJECT');
  });

  it('approves only a purchase holding an item', () => {
    const { service } = setup();
    expect(service.blockersOf(sitePurchase('DRAFT'), facts({ itemCount: 0 })).approve).toBe(
      'Add an item before approving it.',
    );
  });

  it('buys an approved purchase as before, with nothing left to approve', () => {
    const { service } = setup();
    const blockers = service.blockersOf(sitePurchase('APPROVED'), facts());
    expect(blockers.approve).toMatch(/approved already/);
    expect(blockers.release).toBeNull();
    expect(service.availableActions(sitePurchase('APPROVED'), blockers)).toContain('EDIT_ALLOCATIONS');
  });

  it('moves the approval between the expected statuses, keeping the reason only while rejected', async () => {
    const { service, changeApproval } = setup();
    const draft = sitePurchase('DRAFT');
    await service.submit(draft);
    await service.withdraw(draft);
    await service.approve(draft);
    await service.reject(draft, 'Too many');
    expect(changeApproval.mock.calls).toEqual([
      [draft, ['DRAFT', 'REJECTED'], 'SUBMITTED', null],
      [draft, ['SUBMITTED'], 'DRAFT', null],
      [draft, ['DRAFT', 'SUBMITTED', 'REJECTED'], 'APPROVED', null],
      [draft, ['SUBMITTED'], 'REJECTED', 'Too many'],
    ]);
  });
});

describe("PurchasesDomainService — approving the purchasing organization's own purchase", () => {
  const ownPurchase = (approvalStatus: PurchaseRow['approvalStatus']) => purchase({ siteId: null, approvalStatus });

  it('lets the purchasing organization submit its draft, then withdraw it or have it approved or rejected', () => {
    const { service } = setup();
    const draft = service.blockersOf(ownPurchase('DRAFT'), facts());
    expect(service.availableActions(ownPurchase('DRAFT'), draft)).toEqual([
      'CHANGE_NOTES',
      'EDIT_ITEMS',
      'SUBMIT',
      'APPROVE',
      'CANCEL',
      'DELETE',
    ]);
    const submitted = service.blockersOf(ownPurchase('SUBMITTED'), facts());
    expect(service.availableActions(ownPurchase('SUBMITTED'), submitted)).toEqual([
      'CHANGE_NOTES',
      'EDIT_ITEMS',
      'WITHDRAW',
      'APPROVE',
      'REJECT',
      'CANCEL',
      'DELETE',
    ]);
  });

  it('cancels or deletes its unapproved purchase, nothing of it being bought, unless other groups buy lines on it', () => {
    const { service } = setup();
    const draft = service.blockersOf(ownPurchase('DRAFT'), facts());
    expect(draft.cancel).toBeNull();
    expect(draft.delete).toBeNull();
    const shared = service.blockersOf(ownPurchase('DRAFT'), facts({ otherGroupsLineCount: 2 }));
    expect(shared.delete).toMatch(/Other purchasing groups buy 2 lines/);
  });

  it("leaves cancelling a site's unapproved purchase to that site", () => {
    const { service } = setup();
    const blockers = service.blockersOf(purchase({ siteId: 'site-a', approvalStatus: 'SUBMITTED' }), facts());
    expect(blockers.cancel).toMatch(/Its site cancels it/);
    expect(blockers.delete).toMatch(/Its site cancels it/);
  });

  it('buys nothing of it before approval', () => {
    const { service } = setup();
    const blockers = service.blockersOf(ownPurchase('DRAFT'), facts());
    expect(blockers.release).toBe('"PUR-202611-0001" is still a draft; approve it before buying.');
    expect(service.availableActions(ownPurchase('DRAFT'), blockers)).not.toContain('EDIT_ALLOCATIONS');
  });

  it('leaves submitting a site’s draft to that site', () => {
    const { service } = setup();
    const blockers = service.blockersOf(purchase({ siteId: 'site-a', approvalStatus: 'DRAFT' }), facts());
    expect(blockers.submit).toBe('Only the site that raised it does this.');
  });
});

describe('PurchasesDomainService.create', () => {
  function creating() {
    const create = jest.fn((values: object) => Promise.resolve({ id: 'pur-new', ...values }));
    const service = new PurchasesDomainService({
      generatePurchaseNumber: jest.fn().mockResolvedValue('PUR-202612-0030'),
      create,
    } as unknown as PurchasesDomainRepository);
    return { service, create };
  }

  it("opens the purchasing organization's own purchase as a draft, for a user who may approve to approve", async () => {
    const { service, create } = creating();
    await service.create({ quotationsRequired: false });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ siteId: undefined, approvalStatus: 'DRAFT' }));
  });

  it('makes a purchase for a site that site’s draft, whoever creates it', async () => {
    const { service, create } = creating();
    await service.create({ quotationsRequired: false }, { siteId: 'site-a', purchasingOrganizationId: 'po-1' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ siteId: 'site-a', purchasingOrganizationId: 'po-1', approvalStatus: 'DRAFT' }),
    );
  });
});
