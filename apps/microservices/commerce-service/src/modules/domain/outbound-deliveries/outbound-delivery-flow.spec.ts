import {
  OutboundDeliveryActionValues as Action,
  deliveryActions,
  deliveryStep,
  OutboundDeliveryStepValues as Step,
} from './outbound-delivery-flow';

describe('deliveryActions', () => {
  it('starts packing a waiting delivery', () => {
    expect(deliveryActions({ kind: 'SALE', status: 'WAITING', shipmentStatus: 'NOT_SHIPPED', onHold: false })).toEqual([
      Action.START_PACKING,
    ]);
  });

  it('marks a shipped sale packed or takes its pick list back, never handing it over by hand', () => {
    const actions = deliveryActions({ kind: 'SALE', status: 'PACKING', shipmentStatus: 'NOT_SHIPPED', onHold: false });
    expect(actions).toEqual(expect.arrayContaining([Action.MARK_PACKED, Action.UNDO_PICK_LIST]));
    expect(actions).not.toContain(Action.HAND_OVER);
  });

  it('hands a sale nobody ships over at the counter straight from packing', () => {
    expect(deliveryActions({ kind: 'SALE', status: 'PACKING', shipmentStatus: null, onHold: false })).toEqual(
      expect.arrayContaining([Action.HAND_OVER, Action.UNDO_PICK_LIST]),
    );
  });

  it('lets our own vehicle take a packed transfer, which a sale waits for its courier to do', () => {
    const transfer = deliveryActions({
      kind: 'TRANSFER',
      status: 'PACKED',
      shipmentStatus: 'PICKUP_PENDING',
      onHold: false,
    });
    const sale = deliveryActions({ kind: 'SALE', status: 'PACKED', shipmentStatus: 'PICKUP_PENDING', onHold: false });
    expect(transfer).toEqual(expect.arrayContaining([Action.HAND_OVER, Action.UNDO_PACKING]));
    expect(sale).toEqual([Action.UNDO_PACKING]);
  });

  it('offers nothing while its order is on hold', () => {
    expect(deliveryActions({ kind: 'SALE', status: 'WAITING', shipmentStatus: null, onHold: true })).toEqual([]);
  });
});

describe('deliveryStep', () => {
  it('reads a delivery that left from its shipment, and one handed over at the counter as handed over', () => {
    expect(deliveryStep({ status: 'SHIPPED', shipmentStatus: 'DELIVERED' })).toBe(Step.DELIVERED);
    expect(deliveryStep({ status: 'SHIPPED', shipmentStatus: null })).toBe(Step.HANDED_OVER);
    expect(deliveryStep({ status: 'READY_FOR_PICKUP', shipmentStatus: 'PICKUP_PENDING' })).toBe(Step.READY_FOR_PICKUP);
  });
});
