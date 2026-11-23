import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PurchaseOrderScheduleLinesDomainRepository } from '../repositories/purchase-order-schedule-lines.repository';
import {
  type FillableScheduleLine,
  PurchaseOrderScheduleLinesDomainService,
} from './purchase-order-schedule-lines.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(repository: Record<string, jest.Mock> = {}) {
  return new PurchaseOrderScheduleLinesDomainService(
    repository as unknown as PurchaseOrderScheduleLinesDomainRepository,
  );
}

const scheduleLine = (
  id: string,
  deliveryDate: string,
  primaryUomQty: number,
  cancelledPrimaryQty = 0,
): FillableScheduleLine & { purchaseOrderItemId: string } => ({
  id,
  purchaseOrderItemId: 'poi-1',
  purchaseItemAllocationId: `alloc-${id}`,
  deliveryDate,
  primaryUomQty,
  cancelledPrimaryQty,
});

const counters = (receivedPrimaryQty: number, inTransitPrimaryQty = 0, invoicedPrimaryQty = 0) => ({
  receivedPrimaryQty,
  inTransitPrimaryQty,
  invoicedPrimaryQty,
});

describe('PurchaseOrderScheduleLinesDomainService.fillScheduleLines', () => {
  const service = setup();

  it('fills the earliest delivery date first, then by id on the same date', () => {
    const fills = service.fillScheduleLines(counters(70), [
      scheduleLine('c', '2026-11-10', 40),
      scheduleLine('b', '2026-11-05', 30),
      scheduleLine('a', '2026-11-10', 20),
    ]);
    expect(fills.map((fill) => [fill.scheduleLineId, fill.receivedPrimaryQty])).toEqual([
      ['b', 30],
      ['a', 20],
      ['c', 20],
    ]);
  });

  it('fills partly and leaves later schedule lines empty', () => {
    const fills = service.fillScheduleLines(counters(12.5), [
      scheduleLine('a', '2026-11-05', 10),
      scheduleLine('b', '2026-11-06', 10),
      scheduleLine('c', '2026-11-07', 10),
    ]);
    expect(fills.map((fill) => fill.receivedPrimaryQty)).toEqual([10, 2.5, 0]);
  });

  it('keeps free goods and over-delivery on the line, not on any schedule line', () => {
    const fills = service.fillScheduleLines(counters(115, 0, 120), [
      scheduleLine('a', '2026-11-05', 40),
      scheduleLine('b', '2026-11-06', 60),
    ]);
    expect(fills.map((fill) => fill.receivedPrimaryQty)).toEqual([40, 60]);
    expect(fills.map((fill) => fill.invoicedPrimaryQty)).toEqual([40, 60]);
  });

  it('fills only what is due once a schedule line is partly cancelled', () => {
    const fills = service.fillScheduleLines(counters(50), [
      scheduleLine('a', '2026-11-05', 40, 15),
      scheduleLine('b', '2026-11-06', 60),
    ]);
    expect(fills.map((fill) => [fill.duePrimaryQty, fill.receivedPrimaryQty])).toEqual([
      [25, 25],
      [60, 25],
    ]);
  });

  it('spreads what is on its way after what is received', () => {
    const fills = service.fillScheduleLines(counters(30, 50), [
      scheduleLine('a', '2026-11-05', 40),
      scheduleLine('b', '2026-11-06', 60),
    ]);
    expect(fills.map((fill) => [fill.receivedPrimaryQty, fill.inTransitPrimaryQty])).toEqual([
      [30, 10],
      [0, 40],
    ]);
  });

  it('cancels the open quantity of each schedule line, filled by what the line received', async () => {
    const addToCancelled = jest.fn();
    const cancelling = setup({
      findByLineIds: jest
        .fn()
        .mockResolvedValue([scheduleLine('a', '2026-11-05', 40), scheduleLine('b', '2026-11-06', 60)]),
      addToCancelled,
    });
    await cancelling.cancelOpen([{ id: 'poi-1', receivedPrimaryQty: 55.5 }]);
    expect(addToCancelled).toHaveBeenCalledTimes(1);
    expect(addToCancelled).toHaveBeenCalledWith('b', 44.5);
  });

  it('refuses removing schedule lines from a PO that is no longer a draft', async () => {
    const deleteOnPurchaseOrder = jest.fn();
    const removing = setup({ deleteOnPurchaseOrder });
    await expect(
      removing.removeFromDraft({ id: 'po-1', poNumber: 'PO-1', status: 'SENT' }, ['sl-1']),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Not a Draft' }) });
    expect(deleteOnPurchaseOrder).not.toHaveBeenCalled();
  });
});
