import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { OrderPaymentStatusValues, OrderSourceValues, OrderStatusValues, OrderTypeValues } from '@/db/schema';
import type { CreateOrderDto } from '../dto/request/create-order.dto';
import type { PaidOrderInput } from '../dto/request/paid-order-input.dto';
import type { OrdersDomainRepository } from '../repositories/orders.repository';
import { OrdersDomainService } from './orders.service';

function setup() {
  const createItems = jest.fn().mockResolvedValue([{ id: 'line-1' }, { id: 'line-2' }]);
  const createItemComponents = jest.fn();
  const order = {
    id: 'order-1',
    orderNumber: 'ORD-00001',
    type: OrderTypeValues.TAKEAWAY,
    channel: OrderSourceValues.WALK_IN,
    status: OrderStatusValues.UNFULFILLED,
    paymentStatus: OrderPaymentStatusValues.COD,
    currencyCode: 'INR',
    subtotal: 0n,
    taxAmount: 0n,
    serviceCharge: 0n,
    deliveryCharge: 0n,
    discountAmount: 0n,
    totalAmount: 0n,
    placedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const repository = {
    generateOrderNumber: jest.fn().mockResolvedValue('ORD-00001'),
    findVariantWithOffering: jest
      .fn()
      .mockResolvedValue({ offeringId: 'offering-1', offeringName: 'Tea', dimensions: [] }),
    create: jest.fn().mockResolvedValue(order),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
    createItems,
    createItemComponents,
  } as unknown as OrdersDomainRepository;
  return { service: new OrdersDomainService(repository), createItems, createItemComponents };
}

beforeAll(() => Logger.overrideLogger(false));

describe('OrdersDomainService components', () => {
  it("copies each line's bill of materials onto the lines of an order staff place", async () => {
    const { service, createItems, createItemComponents } = setup();
    await service.create(
      {
        type: OrderTypeValues.TAKEAWAY,
        channel: OrderSourceValues.WALK_IN,
        items: [
          { offeringVariantId: 'variant-1', quantity: 1 },
          { offeringVariantId: 'variant-2', quantity: 2 },
        ],
      } as CreateOrderDto,
      'INR',
    );
    expect(createItems).toHaveBeenCalled();
    expect(createItemComponents).toHaveBeenCalledWith(['line-1', 'line-2']);
  });

  it("copies each line's bill of materials onto the lines of an order made from a paid checkout", async () => {
    const { service, createItemComponents } = setup();
    await service.createPaid({
      partyId: 'party-1',
      currencyCode: 'INR',
      type: OrderTypeValues.TAKEAWAY,
      customerName: null,
      customerPhone: null,
      shipmentAddress: null,
      notes: null,
      checkoutId: 'checkout-1',
      paymentIntentId: 'intent-1',
      paidAt: new Date(),
      needsReview: false,
      lines: [
        {
          offeringId: 'offering-1',
          offeringVariantId: 'variant-1',
          name: 'Tea',
          code: 'tea-500g',
          quantity: 1,
          unitPrice: 25000n,
        },
      ],
    } satisfies PaidOrderInput);
    expect(createItemComponents).toHaveBeenCalledWith(['line-1', 'line-2']);
  });
});
