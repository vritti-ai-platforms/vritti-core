import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type OrderItem,
  OrderPaymentStatusValues,
  OrderShipmentStatusValues,
  OrderSourceValues,
  OrderStatusValues,
  OrderTypeValues,
} from '@/db/schema';
import type { PaidOrderInput } from '../dto/request/paid-order-input.dto';
import type { OrdersDomainRepository, OrderWithState, SiteInventoryItem } from '../repositories/orders.repository';
import { OrdersDomainService } from './orders.service';

function inr(value: string): CurrencyAmountDto {
  return Object.assign(new CurrencyAmountDto(), { currency: 'INR', value });
}

function staffOrder(overrides: Partial<OrderWithState> = {}): OrderWithState {
  return {
    id: 'order-1',
    organizationId: 'org-1',
    legalEntityId: 'le-1',
    siteId: 'site-1',
    orderNumber: 'ORD-00001',
    type: OrderTypeValues.TAKEAWAY,
    channel: OrderSourceValues.STAFF,
    status: OrderStatusValues.UNFULFILLED,
    shipmentStatus: null,
    paymentStatus: OrderPaymentStatusValues.UNPAID,
    onHold: false,
    holdReason: null,
    customerId: null,
    partyId: null,
    customerName: 'Asha',
    customerPhone: null,
    shipmentAddress: null,
    shipmentPostalCode: null,
    subtotal: 0n,
    taxAmount: 0n,
    serviceCharge: 0n,
    deliveryCharge: 5000n,
    discountAmount: 1000n,
    totalAmount: 4000n,
    currencyCode: 'INR',
    notes: null,
    placedAt: new Date(),
    fulfilledAt: null,
    deliveredAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelledByCustomer: null,
    paymentIntentId: null,
    needsReview: false,
    checkoutId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    allocationCount: 0,
    packageCount: 0,
    paidAmount: 0n,
    ...overrides,
  };
}

function line(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: 'line-1',
    organizationId: 'org-1',
    orderId: 'order-1',
    offeringId: null,
    offeringVariantId: null,
    name: 'Tea 500g',
    code: 'TEA-500',
    quantity: 2,
    fulfilledQuantity: 0,
    allocatedQuantity: 0,
    unitPrice: 25000n,
    taxRate: 0,
    taxAmount: 0n,
    subtotal: 50000n,
    total: 50000n,
    notes: null,
    createdAt: new Date(),
    ...overrides,
  };
}

const TEA: SiteInventoryItem = { id: 'item-1', name: 'Tea 500g', sku: 'TEA-500', uomId: 'uom-piece' };
const SUGAR: SiteInventoryItem = { id: 'item-2', name: 'Sugar 1kg', sku: 'SUGAR-1KG', uomId: 'uom-bag' };

function setup(order: OrderWithState = staffOrder(), lines: OrderItem[] = []) {
  const repository = {
    generateOrderNumber: jest.fn().mockResolvedValue('ORD-00001'),
    create: jest.fn().mockResolvedValue(order),
    update: jest.fn().mockResolvedValue(order),
    findById: jest.fn().mockResolvedValue(order),
    findWithState: jest.fn().mockResolvedValue(order),
    findItemsByOrderId: jest.fn().mockResolvedValue(lines),
    findItem: jest.fn().mockResolvedValue(lines[0]),
    findSiteInventoryItems: jest.fn().mockResolvedValue([TEA, SUGAR]),
    findInventoryItemIdsOnOrder: jest.fn().mockResolvedValue([]),
    createItems: jest.fn((rows: { code: string }[]) =>
      Promise.resolve(rows.map((row, index) => ({ id: `line-${index + 1}`, code: row.code }))),
    ),
    createComponents: jest.fn(),
    createItemComponents: jest.fn(),
    updateItem: jest.fn(),
    deleteItem: jest.fn(),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
  };
  return { service: new OrdersDomainService(repository as unknown as OrdersDomainRepository), repository };
}

beforeAll(() => Logger.overrideLogger(false));

describe('OrdersDomainService create', () => {
  it('opens a staff order with no items, unpaid, keeping the customer it was given', async () => {
    const { service, repository } = setup();
    const result = await service.create(
      { type: OrderTypeValues.TAKEAWAY, partyId: 'party-1', customerName: 'Asha', customerPhone: '+919812345678' },
      'INR',
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: OrderSourceValues.STAFF,
        paymentStatus: OrderPaymentStatusValues.UNPAID,
        status: OrderStatusValues.UNFULFILLED,
        shipmentStatus: null,
        partyId: 'party-1',
        customerName: 'Asha',
        customerPhone: '+919812345678',
        shipmentAddress: null,
        shipmentPostalCode: null,
        totalAmount: 0n,
      }),
    );
    expect(repository.createItems).not.toHaveBeenCalled();
    expect(result.data).toEqual({ id: 'order-1', orderNumber: 'ORD-00001' });
  });

  it('keeps the delivery address and its postal code on a delivery order', async () => {
    const { service, repository } = setup();
    const shipmentAddress = { line1: '12 MG Road', city: 'Hyderabad', state: 'Telangana', postalCode: '500081' };
    await service.create(
      {
        type: OrderTypeValues.DELIVERY,
        partyId: 'party-1',
        customerName: 'Asha',
        customerPhone: '+919812345678',
        shipmentAddress,
      },
      'INR',
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        shipmentStatus: OrderShipmentStatusValues.NOT_SHIPPED,
        shipmentAddress,
        shipmentPostalCode: '500081',
      }),
    );
  });

  it("copies each line's bill of materials onto the lines of an order made from a paid checkout", async () => {
    const { service, repository } = setup();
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
    expect(repository.createItemComponents).toHaveBeenCalledWith(['line-1']);
  });
});

describe('OrdersDomainService lines', () => {
  it('adds several items as lines made of the items themselves and totals the order once', async () => {
    const tea = line({ quantity: 2, unitPrice: 25000n, taxRate: 5, subtotal: 50000n, taxAmount: 2500n, total: 52500n });
    const sugar = line({
      id: 'line-2',
      name: 'Sugar 1kg',
      code: 'SUGAR-1KG',
      quantity: 1,
      subtotal: 6000n,
      total: 6000n,
    });
    const { service, repository } = setup(staffOrder(), [tea, sugar]);

    const response = await service.addItems({
      id: 'order-1',
      items: [
        { inventoryItemId: 'item-1', quantity: 2, unitPrice: inr('250'), taxRate: 5 },
        { inventoryItemId: 'item-2', quantity: 1, unitPrice: inr('60'), taxRate: 0 },
      ],
    });

    expect(repository.createItems).toHaveBeenCalledTimes(1);
    expect(repository.createItems).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'Tea 500g',
        code: 'TEA-500',
        quantity: 2,
        unitPrice: 25000n,
        subtotal: 50000n,
        taxAmount: 2500n,
        total: 52500n,
      }),
      expect.objectContaining({ name: 'Sugar 1kg', code: 'SUGAR-1KG', quantity: 1, unitPrice: 6000n, total: 6000n }),
    ]);
    expect(repository.createComponents).toHaveBeenCalledWith([
      expect.objectContaining({ orderItemId: 'line-1', inventoryItemId: 'item-1', uomId: 'uom-piece', quantity: 1 }),
      expect.objectContaining({ orderItemId: 'line-2', inventoryItemId: 'item-2', uomId: 'uom-bag', quantity: 1 }),
    ]);
    // 500.00 + 25.00 tax + 60.00 + 50.00 delivery − 10.00 discount, worked out once
    expect(repository.update).toHaveBeenCalledTimes(1);
    expect(repository.update).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({ subtotal: 56000n, taxAmount: 2500n, totalAmount: 62500n }),
    );
    expect(response.data).toEqual([{ id: 'line-1' }, { id: 'line-2' }]);
  });

  it('refuses an item picked twice, naming its place in the items sent', async () => {
    const { service, repository } = setup();
    const error = await service
      .addItems({
        id: 'order-1',
        items: [
          { inventoryItemId: 'item-1', quantity: 1, unitPrice: inr('10'), taxRate: 0 },
          { inventoryItemId: 'item-1', quantity: 2, unitPrice: inr('10'), taxRate: 0 },
        ],
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      errors: [{ field: 'items.1.inventoryItemId', message: 'Picked more than once' }],
    });
    expect(repository.createItems).not.toHaveBeenCalled();
  });

  it('refuses an item already on the order and adds none of the others', async () => {
    const { service, repository } = setup();
    repository.findInventoryItemIdsOnOrder.mockResolvedValue(['item-2']);
    const error = await service
      .addItems({
        id: 'order-1',
        items: [
          { inventoryItemId: 'item-1', quantity: 1, unitPrice: inr('10'), taxRate: 0 },
          { inventoryItemId: 'item-2', quantity: 1, unitPrice: inr('10'), taxRate: 0 },
        ],
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      errors: [{ field: 'items.1.inventoryItemId', message: 'Already on the order' }],
    });
    expect(repository.createItems).not.toHaveBeenCalled();
    expect(repository.createComponents).not.toHaveBeenCalled();
  });

  it('changes a line and totals the order again', async () => {
    const changed = line({ quantity: 3, subtotal: 75000n, total: 75000n });
    const { service, repository } = setup(staffOrder(), [changed]);

    await service.updateItem({ id: 'order-1', itemId: 'line-1', quantity: 3, unitPrice: inr('250') });

    expect(repository.updateItem).toHaveBeenCalledWith(
      'line-1',
      expect.objectContaining({ quantity: 3, unitPrice: 25000n, taxRate: 0, subtotal: 75000n, total: 75000n }),
    );
    expect(repository.update).toHaveBeenCalledWith('order-1', expect.objectContaining({ totalAmount: 79000n }));
  });

  it('removes a line and totals the order again', async () => {
    const { service, repository } = setup(staffOrder({ discountAmount: 0n }), []);
    repository.findItem.mockResolvedValue(line());

    await service.removeItem({ id: 'order-1', itemId: 'line-1' });

    expect(repository.deleteItem).toHaveBeenCalledWith('line-1');
    expect(repository.update).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({ subtotal: 0n, taxAmount: 0n, totalAmount: 5000n }),
    );
  });

  it.each([
    ['stock is set aside', staffOrder({ allocationCount: 1 })],
    ['a package is open', staffOrder({ packageCount: 1 })],
    ['it is being packed', staffOrder({ status: OrderStatusValues.PACKING_IN_PROGRESS })],
    ['it is on hold', staffOrder({ onHold: true })],
    ['it came from a checkout', staffOrder({ channel: OrderSourceValues.ONLINE })],
  ])('refuses to change the items once %s', async (_, order) => {
    const { service, repository } = setup(order, [line()]);
    await expect(
      service.addItems({
        id: 'order-1',
        items: [{ inventoryItemId: 'item-1', quantity: 1, unitPrice: inr('10'), taxRate: 0 }],
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.updateItem({ id: 'order-1', itemId: 'line-1', quantity: 1, unitPrice: inr('10') }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(service.removeItem({ id: 'order-1', itemId: 'line-1' })).rejects.toMatchObject({ status: 409 });
    expect(repository.createItems).not.toHaveBeenCalled();
    expect(repository.updateItem).not.toHaveBeenCalled();
    expect(repository.deleteItem).not.toHaveBeenCalled();
  });

  it('refuses an item the site does not carry', async () => {
    const { service, repository } = setup();
    const error = await service
      .addItems({
        id: 'order-1',
        items: [
          { inventoryItemId: 'item-1', quantity: 1, unitPrice: inr('10'), taxRate: 0 },
          { inventoryItemId: 'item-9', quantity: 1, unitPrice: inr('10'), taxRate: 0 },
        ],
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      errors: [{ field: 'items.1.inventoryItemId', message: 'Not carried at this site' }],
    });
    expect(repository.createItems).not.toHaveBeenCalled();
  });

  it('refuses a price in another currency', async () => {
    const { service } = setup();
    await expect(
      service.addItems({
        id: 'order-1',
        items: [
          {
            inventoryItemId: 'item-1',
            quantity: 1,
            unitPrice: Object.assign(new CurrencyAmountDto(), { currency: 'USD', value: '1' }),
            taxRate: 0,
          },
        ],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('refuses a discount larger than the order', async () => {
    const { service, repository } = setup(staffOrder(), [line()]);
    await expect(
      service.updateCharges({ id: 'order-1', deliveryCharge: inr('0'), discountAmount: inr('600') }),
    ).rejects.toMatchObject({ status: 400 });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses to pack an order with no items', async () => {
    const { service, repository } = setup(staffOrder(), []);
    await expect(service.updateStatus('order-1', OrderStatusValues.PACKING_IN_PROGRESS)).rejects.toMatchObject({
      status: 400,
    });
    expect(repository.update).not.toHaveBeenCalled();
  });
});

describe('OrdersDomainService payment status', () => {
  it('sets the payment status staff choose', async () => {
    const { service, repository } = setup();
    await service.setPaymentStatus('order-1', OrderPaymentStatusValues.PARTIALLY_PAID);
    expect(repository.update).toHaveBeenCalledWith('order-1', {
      paymentStatus: OrderPaymentStatusValues.PARTIALLY_PAID,
    });
  });

  it('leaves an order whose gateway payment is being refunded alone', async () => {
    const { service, repository } = setup(staffOrder({ paymentStatus: OrderPaymentStatusValues.REFUND_INITIATED }));
    await expect(service.setPaymentStatus('order-1', OrderPaymentStatusValues.PAID)).rejects.toMatchObject({
      status: 409,
    });
    expect(repository.update).not.toHaveBeenCalled();
  });
});
