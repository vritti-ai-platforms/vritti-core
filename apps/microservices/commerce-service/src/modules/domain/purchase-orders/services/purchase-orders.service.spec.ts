import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type {
  PurchaseOrderLineCounters,
  PurchaseOrderRow,
  PurchaseOrdersDomainRepository,
} from '../repositories/purchase-orders.repository';
import type { PurchaseOrderDeliveryCostsDomainService } from './purchase-order-delivery-costs.service';
import { type PurchaseOrderEnrollmentSnapshot, PurchaseOrdersDomainService } from './purchase-orders.service';

const line = (counters: Partial<PurchaseOrderLineCounters> = {}): PurchaseOrderLineCounters => ({
  purchaseOrderId: 'po-1',
  primaryUomQty: 100,
  freePrimaryQty: 10,
  receivedPrimaryQty: 0,
  invoicedPrimaryQty: 0,
  returnedPrimaryQty: 0,
  cancelledPrimaryQty: 0,
  deliveryCompleted: false,
  finalInvoice: false,
  ...counters,
});

function serviceWith(
  repository: Partial<Record<keyof PurchaseOrdersDomainRepository, jest.Mock>>,
  deliveryCosts: Partial<Record<keyof PurchaseOrderDeliveryCostsDomainService, jest.Mock>> = {},
) {
  return new PurchaseOrdersDomainService(
    {
      findSupplyingSiteId: jest.fn().mockResolvedValue(null),
      ...repository,
    } as unknown as PurchaseOrdersDomainRepository,
    {
      copySupplierTerms: jest.fn(),
      reset: jest.fn(),
      sync: jest.fn(),
      requireWorkedOut: jest.fn(),
      ...deliveryCosts,
    } as unknown as PurchaseOrderDeliveryCostsDomainService,
  );
}

beforeAll(() => Logger.overrideLogger(false));

describe('PurchaseOrdersDomainService.deriveStatuses', () => {
  const service = serviceWith({});

  it('has nothing to invoice on a PO no invoice follows, once received', () => {
    expect(service.deriveStatuses([line({ receivedPrimaryQty: 100 })], false).invoiceStatus).toBe('NOTHING_TO_INVOICE');
  });

  it('is not received and has nothing to invoice before any receipt', () => {
    expect(service.deriveStatuses([line()], true)).toEqual({
      receiptStatus: 'NOT_RECEIVED',
      invoiceStatus: 'NOTHING_TO_INVOICE',
    });
  });

  it('is partially received and to invoice once some goods arrive', () => {
    expect(service.deriveStatuses([line({ receivedPrimaryQty: 40 })], true)).toEqual({
      receiptStatus: 'PARTIAL',
      invoiceStatus: 'TO_INVOICE',
    });
  });

  it('is fully received once received covers ordered plus free on every line', () => {
    const lines = [
      line({ receivedPrimaryQty: 110 }),
      line({ primaryUomQty: 5, freePrimaryQty: 0, receivedPrimaryQty: 5 }),
    ];
    expect(service.deriveStatuses(lines, true).receiptStatus).toBe('RECEIVED');
  });

  it('stays partial while one line is short', () => {
    const lines = [line({ receivedPrimaryQty: 110 }), line({ receivedPrimaryQty: 109.999 })];
    expect(service.deriveStatuses(lines, true).receiptStatus).toBe('PARTIAL');
  });

  it('counts a line cancelled short as fully received at what arrived', () => {
    expect(
      service.deriveStatuses([line({ receivedPrimaryQty: 60, cancelledPrimaryQty: 50 })], true).receiptStatus,
    ).toBe('RECEIVED');
  });

  it('is partially invoiced until invoiced covers the due quantity on every line', () => {
    expect(
      service.deriveStatuses([line({ receivedPrimaryQty: 110, invoicedPrimaryQty: 50 })], true).invoiceStatus,
    ).toBe('PARTIAL');
  });

  it('is invoiced once invoiced (with free) covers ordered + free − cancelled on every line', () => {
    expect(
      service.deriveStatuses([line({ receivedPrimaryQty: 60, cancelledPrimaryQty: 50, invoicedPrimaryQty: 60 })], true),
    ).toEqual({ receiptStatus: 'RECEIVED', invoiceStatus: 'INVOICED' });
  });

  it('has nothing to invoice when what was received is returned', () => {
    expect(service.deriveStatuses([line({ receivedPrimaryQty: 20, returnedPrimaryQty: 20 })], true).invoiceStatus).toBe(
      'NOTHING_TO_INVOICE',
    );
  });

  it('is not received for a PO without lines', () => {
    expect(service.deriveStatuses([], true)).toEqual({
      receiptStatus: 'NOT_RECEIVED',
      invoiceStatus: 'NOTHING_TO_INVOICE',
    });
  });
});

describe('PurchaseOrdersDomainService.syncProgress', () => {
  it('writes only the orders whose derived statuses changed', async () => {
    const update = jest.fn();
    const service = serviceWith({
      findProgress: jest.fn().mockResolvedValue([
        {
          id: 'po-1',
          poNumber: 'PO-1',
          receiptStatus: 'NOT_RECEIVED',
          invoiceStatus: 'NOTHING_TO_INVOICE',
          invoiceExpected: true,
        },
        { id: 'po-2', poNumber: 'PO-2', receiptStatus: 'PARTIAL', invoiceStatus: 'TO_INVOICE', invoiceExpected: true },
      ]),
      findLineCounters: jest
        .fn()
        .mockResolvedValue([
          line({ purchaseOrderId: 'po-1', receivedPrimaryQty: 110 }),
          line({ purchaseOrderId: 'po-2', receivedPrimaryQty: 30 }),
        ]),
      update,
    });

    await service.syncProgress(['po-1', 'po-2', 'po-1']);

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('po-1', { receiptStatus: 'RECEIVED', invoiceStatus: 'TO_INVOICE' });
  });
});

const po = (overrides: Partial<PurchaseOrderRow> = {}): PurchaseOrderRow =>
  ({
    id: 'po-1',
    poNumber: 'PO-1',
    status: 'DRAFT',
    receiptStatus: 'NOT_RECEIVED',
    currencyCode: 'INR',
    exchangeRate: { fromUnits: 1, toUnits: 1 },
    conversionRates: {},
    itemCount: 0,
    totalAmount: 1000n,
    hasPostedGoodsReceipt: false,
    sendRequestedBy: null,
    ...overrides,
  }) as PurchaseOrderRow;

const contact = {
  orderContactName: 'Ann Lee',
  orderEmail: 'orders@acme.test',
  orderPhone: '+1 555 0100',
  orderAddress: { countryCode: 'US', line1: '1 Main St', city: 'Springfield', region: 'IL', postalCode: '62701' },
};

const supplier = {
  id: 'sup-2',
  name: 'Acme',
  currencyCode: 'USD',
  currencyCodes: ['USD'],
  paymentTermId: 'pt-1',
  contact,
};

const rejection = (label: string, field?: string) => ({
  response: expect.objectContaining(field ? { label, errors: [expect.objectContaining({ field })] } : { label }),
});

describe('PurchaseOrdersDomainService validations', () => {
  it('reports a purchase order out of reach', async () => {
    const service = serviceWith({ findDetail: jest.fn().mockResolvedValue(undefined) });
    await expect(service.findDetailOrThrow('po-1')).rejects.toMatchObject({ status: 404 });
  });

  it('asks for an exchange rate when the order moves to another currency than the legal entity', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(service.changeSupplier(po(), supplier, 'INR', undefined)).rejects.toMatchObject(
      rejection('Exchange Rate Required', 'exchangeRate'),
    );
  });

  it('marks delivery completed only on a confirmed order', () => {
    const service = serviceWith({});
    expect(() => service.assertDeliveryCompletable(po({ status: 'CONFIRMED' }))).not.toThrow();
    expect(() => service.assertDeliveryCompletable(po({ status: 'SENT' }))).toThrow(
      expect.objectContaining(rejection('Cannot Mark Delivery Completed')),
    );
  });

  it('refuses cancelling an order goods were received against', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.changeStatus(po({ status: 'CONFIRMED', receiptStatus: 'PARTIAL' }), 'CANCELLED'),
    ).rejects.toMatchObject(rejection('Cannot Cancel'));
  });

  it('changes the supplier only of a draft without lines and posted receipts', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.changeSupplier(po({ status: 'SENT' }), supplier, 'INR', { fromUnits: 1, toUnits: 80 }),
    ).rejects.toMatchObject(rejection('Cannot Change Supplier'));
    await expect(
      service.changeSupplier(po({ itemCount: 1 }), supplier, 'INR', { fromUnits: 1, toUnits: 80 }),
    ).rejects.toMatchObject(rejection('Cannot Change Supplier'));
    await expect(
      service.changeSupplier(po({ hasPostedGoodsReceipt: true }), supplier, 'INR', { fromUnits: 1, toUnits: 80 }),
    ).rejects.toMatchObject(rejection('Cannot Change Supplier'));
  });

  it('locks rates once a receipt is posted', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.changeExchangeRate(po({ hasPostedGoodsReceipt: true }), { fromUnits: 1, toUnits: 80 }, undefined, 'INR'),
    ).rejects.toMatchObject(rejection('Cannot Change Exchange Rate'));
    await expect(
      service.setConversionRate(po({ hasPostedGoodsReceipt: true }), 'USD', { fromUnits: 1, toUnits: 80 }),
    ).rejects.toMatchObject(rejection('Cannot Change Conversion Rate'));
  });

  it('locks the tax date past confirmation', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(service.updateTaxDate(po({ status: 'DELIVERY_COMPLETED' }), '2026-11-02')).rejects.toMatchObject(
      rejection('Cannot Change Tax Date', 'taxDate'),
    );
  });
});

const enrollment = (overrides: Partial<PurchaseOrderEnrollmentSnapshot> = {}): PurchaseOrderEnrollmentSnapshot => ({
  ordering: 'ORDER_REQUIRED',
  approvalEnabled: true,
  approvalThreshold: 100_000n,
  approvalCurrencyCode: 'INR',
  qualityCheckEnabled: false,
  ...overrides,
});

describe('PurchaseOrdersDomainService.requiresApproval', () => {
  const service = serviceWith({});
  const amount = (total: bigint | null, currencyCodes = ['INR']) => ({ currencyCodes, total });

  it('never applies while approval is off', () => {
    expect(service.requiresApproval(enrollment({ approvalEnabled: false }), amount(1_000_000n))).toBe(false);
  });

  it('skips approval below the threshold and needs it at or above', () => {
    expect(service.requiresApproval(enrollment(), amount(99_999n))).toBe(false);
    expect(service.requiresApproval(enrollment(), amount(100_000n))).toBe(true);
  });

  it('always needs approval without a threshold', () => {
    expect(service.requiresApproval(enrollment({ approvalThreshold: null }), amount(1n))).toBe(true);
  });

  it("always needs approval in another currency than the supplier's purchasing-org record's", () => {
    expect(service.requiresApproval(enrollment(), amount(1n, ['USD']))).toBe(true);
  });

  it("compares a total in the site's legal entity currency through the PO's rate when the threshold is in it", () => {
    const usd = { currencyCode: 'USD', exchangeRate: { fromUnits: 1, toUnits: 83 }, totalAmount: 1_000n };
    const amount = service.approvalAmountOf(usd, 'INR', 'INR');
    expect(amount).toEqual({ currencyCodes: ['INR'], total: 83_000n });
    expect(service.requiresApproval(enrollment(), amount)).toBe(false);
    expect(service.requiresApproval(enrollment(), service.approvalAmountOf(usd, 'INR', 'OMR'))).toBe(true);
  });

  it('needs approval while the total is unknown', () => {
    expect(service.requiresApproval(enrollment(), amount(null))).toBe(true);
  });
});

describe('PurchaseOrdersDomainService approval workflow', () => {
  const approvers = (userId: string | null, approverUserIds = ['user-2', 'user-3']) => ({ userId, approverUserIds });

  it('waits for approval when the enrollment asks for it, copying the enrollment and who asked', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    const reached = await service.requestSend(
      po({ totalAmount: 150_000n }),
      enrollment({ qualityCheckEnabled: true }),
      'user-1',
      undefined,
      null,
    );
    expect(reached).toBe('PENDING_APPROVAL');
    expect(update).toHaveBeenCalledWith(
      'po-1',
      expect.objectContaining({
        status: 'PENDING_APPROVAL',
        approvalEnabled: true,
        approvalThreshold: 100_000n,
        qualityCheckEnabled: true,
        sendRequestedBy: 'user-1',
        sendRequestedAt: expect.any(Date),
        rejectionReason: null,
        rejectedBy: null,
        rejectedAt: null,
      }),
    );
  });

  it('sends at once below the threshold or with approval off', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.requestSend(po({ totalAmount: 99_999n }), enrollment(), 'user-1', undefined, null),
    ).resolves.toBe('SENT');
    await expect(
      service.requestSend(po(), enrollment({ approvalEnabled: false }), 'user-1', undefined, null),
    ).resolves.toBe('SENT');
  });

  it('sends only a draft with a priced total', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.requestSend(po({ totalAmount: 0n }), enrollment(), 'user-1', undefined, null),
    ).rejects.toMatchObject(rejection('Cannot Send'));
    await expect(
      service.requestSend(po({ status: 'APPROVED' }), enrollment(), 'user-1', undefined, null),
    ).rejects.toMatchObject({
      status: 409,
    });
  });

  it('approves as an approver who did not ask to send it', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await service.approve(po({ status: 'PENDING_APPROVAL', sendRequestedBy: 'user-1' }), approvers('user-2'));
    expect(update).toHaveBeenCalledWith(
      'po-1',
      expect.objectContaining({ status: 'APPROVED', approvedBy: 'user-2', approvedAt: expect.any(Date) }),
    );
  });

  it('refuses self-approval', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await expect(
      service.approve(
        po({ status: 'PENDING_APPROVAL', sendRequestedBy: 'user-2' }),
        approvers('user-2', ['user-2', 'user-3']),
      ),
    ).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({ detail: expect.stringContaining('another approver') }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a user who is not an approver', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.approve(po({ status: 'PENDING_APPROVAL', sendRequestedBy: 'user-1' }), approvers('user-9')),
    ).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({ detail: expect.stringContaining('Only the approvers') }),
    });
    await expect(
      service.reject(po({ status: 'PENDING_APPROVAL' }), approvers('user-9'), 'Too much'),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('approves only a PO waiting for approval', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(service.approve(po({ status: 'DRAFT' }), approvers('user-2'))).rejects.toMatchObject({
      status: 409,
    });
  });

  it('rejects back to draft with the reason', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await service.reject(
      po({ status: 'PENDING_APPROVAL', sendRequestedBy: 'user-2' }),
      approvers('user-2'),
      'Too much',
    );
    expect(update).toHaveBeenCalledWith('po-1', {
      status: 'DRAFT',
      rejectionReason: 'Too much',
      rejectedBy: 'user-2',
      rejectedAt: expect.any(Date),
    });
  });

  it('sends an approved PO as it was approved', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await service.sendApproved(po({ status: 'APPROVED', totalAmount: 0n }), null);
    expect(update).toHaveBeenCalledWith('po-1', { status: 'SENT' });
    await expect(service.sendApproved(po({ status: 'PENDING_APPROVAL' }), null)).rejects.toMatchObject({ status: 409 });
  });

  it('moves an approved PO back to draft, dropping its approval', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await service.backToDraft(po({ status: 'APPROVED' }));
    expect(update).toHaveBeenCalledWith('po-1', { status: 'DRAFT', approvedBy: null, approvedAt: null });
    await expect(service.backToDraft(po({ status: 'PENDING_APPROVAL' }))).rejects.toMatchObject({ status: 409 });
  });

  it('neither sends nor confirms an order whose delivery costs are not known', async () => {
    const update = jest.fn();
    const refusal = new Error('not known');
    const service = serviceWith({ update }, { requireWorkedOut: jest.fn().mockRejectedValue(refusal) });
    await expect(service.requestSend(po(), enrollment(), 'user-1', undefined, null)).rejects.toBe(refusal);
    await expect(service.sendApproved(po({ status: 'APPROVED' }), null)).rejects.toBe(refusal);
    await expect(service.changeStatus(po({ status: 'SENT' }), 'CONFIRMED')).rejects.toBe(refusal);
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses sending through a status change', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await expect(service.changeStatus(po(), 'SENT')).rejects.toMatchObject(rejection('Cannot Change Status', 'status'));
    await expect(service.changeStatus(po({ status: 'PENDING_APPROVAL' }), 'APPROVED')).rejects.toMatchObject(
      rejection('Cannot Change Status', 'status'),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('locks the header while the PO waits for approval or is approved', async () => {
    const service = serviceWith({ update: jest.fn() });
    await expect(
      service.changeExchangeRate(
        po({ status: 'PENDING_APPROVAL', currencyCode: 'USD' }),
        { fromUnits: 1, toUnits: 80 },
        undefined,
        'INR',
      ),
    ).rejects.toMatchObject(rejection('Cannot Change Exchange Rate'));
    await expect(
      service.setConversionRate(po({ status: 'APPROVED' }), 'USD', { fromUnits: 1, toUnits: 80 }),
    ).rejects.toMatchObject(rejection('Cannot Change Conversion Rate'));
  });
});

describe('PurchaseOrdersDomainService supplier contact', () => {
  it("moves a draft to another supplier with that supplier's contact", async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await service.changeSupplier(po(), { ...supplier, currencyCode: 'INR', currencyCodes: ['INR'] }, 'INR', undefined);
    expect(update).toHaveBeenCalledWith('po-1', expect.objectContaining({ supplierId: 'sup-2', ...contact }));
  });

  it('sets only the parts of the contact it is given on a draft', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await service.setSupplierContact(po(), { orderEmail: 'buyer@acme.test', orderPhone: null });
    expect(update).toHaveBeenCalledWith('po-1', { orderEmail: 'buyer@acme.test', orderPhone: null });
  });

  it('keeps the contact of a PO no longer a draft as sent', async () => {
    const update = jest.fn();
    const service = serviceWith({ update });
    await expect(service.setSupplierContact(po({ status: 'SENT' }), { orderEmail: null })).rejects.toMatchObject(
      rejection('Cannot Change Supplier Contact'),
    );
    expect(update).not.toHaveBeenCalled();
  });
});
