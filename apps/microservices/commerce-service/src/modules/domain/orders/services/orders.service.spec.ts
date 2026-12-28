import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type OrderItem,
  OrderPaymentStatusValues,
  OrderSourceValues,
  OrderStatusValues,
  OrderTypeValues,
  PricingSchemeStepKindValues,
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
    deliveryStatus: null,
    shipmentStatus: null,
    paymentStatus: OrderPaymentStatusValues.UNPAID,
    onHold: false,
    holdReason: null,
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
    refundDueAmount: 0n,
    totalAmount: 4000n,
    currencyCode: 'INR',
    exchangeRate: { fromUnits: 1, toUnits: 1 },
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
    purchaseOrderId: null,
    salesOrganizationId: null,
    distributionChannelId: null,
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
    purchaseOrderItemId: null,
    name: 'Tea 500g',
    code: 'TEA-500',
    quantity: 2,
    deliveredQuantity: 0,
    cancelledQuantity: 0,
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

const TEA: SiteInventoryItem = {
  pieceUomId: null,
  usualPieceQty: null,
  id: 'item-1',
  name: 'Tea 500g',
  sku: 'TEA-500',
  uomId: 'uom-piece',
  tracking: 'QUANTITY',
};
const SUGAR: SiteInventoryItem = {
  pieceUomId: null,
  usualPieceQty: null,
  id: 'item-2',
  name: 'Sugar 1kg',
  sku: 'SUGAR-1KG',
  uomId: 'uom-bag',
  tracking: 'QUANTITY',
};

function setup(order: OrderWithState = staffOrder(), lines: OrderItem[] = []) {
  const repository = {
    generateOrderNumber: jest.fn().mockResolvedValue('ORD-00001'),
    findItemComponentsByOrderId: jest
      .fn()
      .mockResolvedValue(lines.map((item) => ({ orderItemId: item.id, inventoryItemId: 'item-1', quantity: 1 }))),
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
    createItemPrices: jest.fn().mockResolvedValue(undefined),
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
        partyId: 'party-1',
        customerName: 'Asha',
        customerPhone: '+919812345678',
        shipmentAddress: null,
        totalAmount: 0n,
      }),
    );
    expect(repository.createItems).not.toHaveBeenCalled();
    expect(result.data).toEqual({ id: 'order-1', orderNumber: 'ORD-00001' });
  });

  it('keeps the delivery address on a delivery order', async () => {
    const { service, repository } = setup();
    const shipmentAddress = {
      countryCode: 'IN',
      line1: '12 MG Road',
      city: 'Hyderabad',
      region: 'Telangana',
      postalCode: '500081',
    };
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
        shipmentAddress,
      }),
    );
  });

  it("copies each line's bill of materials onto the lines of an order made from a paid checkout", async () => {
    const { service, repository } = setup();
    await service.createPaid({
      partyId: 'party-1',
      salesOrganizationId: 'sales-org-1',
      distributionChannelId: 'channel-1',
      currencyCode: 'INR',
      exchangeRate: { fromUnits: 1, toUnits: 1 },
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
          lineTotal: 25000n,
          taxValue: 0n,
          priceSteps: [],
        },
      ],
    } satisfies PaidOrderInput);
    expect(repository.createItemComponents).toHaveBeenCalledWith(['line-1']);
  });

  it('keeps the tax and every pricing step of a line bought at a checkout', async () => {
    const tea = line({ code: 'tea-500g' });
    const { service, repository } = setup(staffOrder(), [tea]);
    const step = {
      kind: PricingSchemeStepKindValues.ELEMENT,
      priceElementId: 'element-price',
      basis: null,
      percent: null,
      rate: null,
      recordId: null,
      taxComponentId: null,
      isReplaced: false,
      isStatistical: false,
      isExcluded: false,
      isTax: false,
    };
    await service.createPaid({
      partyId: 'party-1',
      salesOrganizationId: 'sales-org-1',
      distributionChannelId: 'channel-1',
      currencyCode: 'INR',
      exchangeRate: { fromUnits: 1, toUnits: 1 },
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
          quantity: 2,
          unitPrice: 25000n,
          // 500.00 before tax and 25.00 of tax
          lineTotal: 52500n,
          taxValue: 2500n,
          priceSteps: [
            { ...step, stepNumber: 10, name: 'Price', rate: '25000', value: '50000', recordId: 'record-1' },
            {
              ...step,
              stepNumber: 20,
              name: 'IGST',
              basis: '50000',
              percent: 5,
              value: '2500',
              taxComponentId: 'component-igst',
              isTax: true,
            },
          ],
        },
      ],
    } satisfies PaidOrderInput);

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal: 50000n, taxAmount: 2500n, totalAmount: 52500n }),
    );
    expect(repository.createItems).toHaveBeenCalledWith([
      expect.objectContaining({ unitPrice: 25000n, subtotal: 50000n, taxAmount: 2500n, total: 52500n }),
    ]);
    expect(repository.createItemPrices).toHaveBeenCalledWith([
      expect.objectContaining({
        orderItemId: 'line-1',
        position: 0,
        stepNumber: 10,
        name: 'Price',
        rate: 25000n,
        value: 50000n,
        catalogPriceRecordId: 'record-1',
        isTax: false,
      }),
      expect.objectContaining({
        orderItemId: 'line-1',
        position: 1,
        stepNumber: 20,
        name: 'IGST',
        basis: 50000n,
        percent: 5,
        value: 2500n,
        taxComponentId: 'component-igst',
        isTax: true,
      }),
    ]);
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
    ['it left the store', staffOrder({ status: OrderStatusValues.FULFILLED })],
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

  it('cancels what is still to go of every line when staff cancel the order', async () => {
    const { service, repository } = setup(staffOrder(), [line({ quantity: 3, deliveredQuantity: 0 })]);
    await service.updateStatus('order-1', OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT, null);
    expect(repository.updateItem).toHaveBeenCalledWith('line-1', { cancelledQuantity: 3 });
    expect(repository.update).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({ status: OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT, cancelledByCustomer: false }),
    );
  });

  it('starts a return only once the courier delivered the order', async () => {
    const shipped = staffOrder({ status: OrderStatusValues.FULFILLED, shipmentStatus: 'IN_TRANSIT' });
    const { service } = setup(shipped, [line()]);
    await expect(
      service.updateStatus('order-1', OrderStatusValues.RETURN_INITIATED, 'IN_TRANSIT'),
    ).rejects.toMatchObject({
      status: 400,
    });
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

describe('OrdersDomainService B2B orders', () => {
  const b2bOrder = staffOrder({
    type: OrderTypeValues.B2B,
    channel: OrderSourceValues.PURCHASE_ORDER,
    paymentStatus: null,
    purchaseOrderId: 'po-1',
    partyId: 'party-le-b',
  });

  it('places the order for a PO under its sales area, a line per PO line for the product sold, with its pricing steps', async () => {
    const { service, repository } = setup(b2bOrder);
    repository.createItems = jest.fn((rows: { code: string; purchaseOrderItemId?: string }[]) =>
      Promise.resolve(rows.map((row, index) => ({ id: `line-${index + 1}`, ...row }))),
    );
    await service.createForPurchaseOrder(
      {
        purchaseOrderId: 'po-1',
        poNumber: 'PO-0001',
        partyId: 'party-le-b',
        receivingSiteName: 'Benz Circle',
        receivingAddress: { countryCode: 'IN', line1: 'MG Road' },
        currencyCode: 'INR',
        salesOrganizationId: 'sales-org-1',
        distributionChannelId: 'channel-intercompany',
        lines: [
          {
            purchaseOrderItemId: 'po-line-1',
            inventoryItemId: 'item-1',
            quantity: 2.5,
            unitPrice: 1000n,
            stockUnitsPerSalesUnit: 1,
            offeringId: 'offering-tea',
            offeringVariantId: 'variant-tea-500',
            name: 'Tea',
            code: 'tea-500g',
            priceSteps: [
              {
                stepNumber: 10,
                kind: PricingSchemeStepKindValues.ELEMENT,
                priceElementId: 'element-cost',
                name: 'Cost',
                basis: null,
                percent: null,
                rate: '1000',
                value: '2500',
                recordId: null,
                taxComponentId: null,
                isReplaced: false,
                isStatistical: false,
                isExcluded: false,
                isTax: false,
              },
            ],
          },
        ],
      },
      'site-wh',
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: OrderTypeValues.B2B,
        channel: OrderSourceValues.PURCHASE_ORDER,
        paymentStatus: null,
        purchaseOrderId: 'po-1',
        salesOrganizationId: 'sales-org-1',
        distributionChannelId: 'channel-intercompany',
        customerName: 'Benz Circle',
        subtotal: 2500n,
        taxAmount: 0n,
      }),
    );
    expect(repository.createItems).toHaveBeenCalledWith([
      expect.objectContaining({
        offeringVariantId: 'variant-tea-500',
        offeringId: 'offering-tea',
        name: 'Tea',
        code: 'tea-500g',
        quantity: 2.5,
        unitPrice: 1000n,
      }),
    ]);
    expect(repository.createItemPrices).toHaveBeenCalledWith([
      expect.objectContaining({ orderItemId: 'line-1', position: 0, name: 'Cost', rate: 1000n, value: 2500n }),
    ]);
    expect(repository.createComponents).toHaveBeenCalledWith([
      expect.objectContaining({ orderItemId: 'line-1', inventoryItemId: 'item-1', quantity: 1 }),
    ]);
  });

  it('refuses a serial-tracked item, which moving stock between sites does not handle', async () => {
    const { service, repository } = setup(b2bOrder);
    repository.findSiteInventoryItems.mockResolvedValue([{ ...TEA, tracking: 'SERIAL' }]);
    await expect(
      service.createForPurchaseOrder(
        {
          purchaseOrderId: 'po-1',
          poNumber: 'PO-0001',
          partyId: 'party-le-b',
          receivingSiteName: 'Benz Circle',
          receivingAddress: { countryCode: 'IN', line1: 'MG Road' },
          currencyCode: 'INR',
          salesOrganizationId: 'sales-org-1',
          distributionChannelId: 'channel-intercompany',
          lines: [
            {
              purchaseOrderItemId: 'po-line-1',
              inventoryItemId: 'item-1',
              quantity: 1,
              unitPrice: 0n,
              stockUnitsPerSalesUnit: 1,
              offeringId: 'offering-tea',
              offeringVariantId: 'variant-tea-500',
              name: 'Tea',
              code: 'tea-500g',
              priceSteps: [],
            },
          ],
        },
        'site-wh',
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('stays partly delivered while a line of a delivery that went short still has something to go', async () => {
    const { service, repository } = setup(b2bOrder, [line({ purchaseOrderItemId: 'po-line-1', quantity: 10 })]);
    repository.findItemsByOrderId
      .mockResolvedValueOnce([line({ purchaseOrderItemId: 'po-line-1', quantity: 10 })])
      .mockResolvedValueOnce([line({ purchaseOrderItemId: 'po-line-1', quantity: 10, deliveredQuantity: 6 })]);
    await service.applyGoodsIssue('order-1', new Map([['line-1', 6]]), { cancelRest: false, handedToCustomer: false });
    expect(repository.updateItem).toHaveBeenCalledWith('line-1', { deliveredQuantity: 6, cancelledQuantity: 0 });
    expect(repository.update).toHaveBeenCalledWith('order-1', { status: OrderStatusValues.PARTIALLY_FULFILLED });
  });

  it('fulfils the order once every line went in full', async () => {
    const { service, repository } = setup(b2bOrder, [line({ purchaseOrderItemId: 'po-line-1', quantity: 10 })]);
    repository.findItemsByOrderId
      .mockResolvedValueOnce([line({ purchaseOrderItemId: 'po-line-1', quantity: 10 })])
      .mockResolvedValueOnce([line({ purchaseOrderItemId: 'po-line-1', quantity: 10, deliveredQuantity: 10 })]);
    await service.applyGoodsIssue('order-1', new Map([['line-1', 10]]), { cancelRest: false, handedToCustomer: false });
    expect(repository.update).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({ status: OrderStatusValues.FULFILLED, fulfilledAt: expect.any(Date) }),
    );
  });

  it("cancels what did not go of a shop order's lines and hands it to its customer at the counter", async () => {
    const shop = staffOrder({ channel: OrderSourceValues.ONLINE, paymentStatus: OrderPaymentStatusValues.COD });
    const { service, repository } = setup(shop, [line({ quantity: 2 })]);
    repository.findItemsByOrderId
      .mockResolvedValueOnce([line({ quantity: 2 })])
      .mockResolvedValueOnce([line({ quantity: 2, deliveredQuantity: 1, cancelledQuantity: 1 })]);
    await service.applyGoodsIssue('order-1', new Map([['line-1', 1]]), { cancelRest: true, handedToCustomer: true });
    expect(repository.updateItem).toHaveBeenCalledWith('line-1', { deliveredQuantity: 1, cancelledQuantity: 1 });
    expect(repository.update).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({
        status: OrderStatusValues.PARTIALLY_FULFILLED,
        deliveredAt: expect.any(Date),
        paymentStatus: OrderPaymentStatusValues.COD_PAID,
      }),
    );
  });

  it('follows its PO down to what it still orders, never below what already went', async () => {
    const { service, repository } = setup(b2bOrder, [
      line({ purchaseOrderItemId: 'po-line-1', quantity: 10, deliveredQuantity: 4, unitPrice: 1000n }),
    ]);
    await expect(service.followPurchaseOrder(b2bOrder, new Map([['po-line-1', 3]]))).rejects.toMatchObject({
      status: 409,
    });
    await service.followPurchaseOrder(b2bOrder, new Map([['po-line-1', 6]]));
    expect(repository.updateItem).toHaveBeenCalledWith('line-1', expect.objectContaining({ quantity: 6 }));
  });

  it('cancels an intercompany order whose PO orders nothing more and that sent nothing', async () => {
    const { service, repository } = setup(b2bOrder, [line({ purchaseOrderItemId: 'po-line-1', quantity: 2 })]);
    const emptied = [line({ purchaseOrderItemId: 'po-line-1', quantity: 0 })];
    repository.findItemsByOrderId
      .mockResolvedValueOnce([line({ purchaseOrderItemId: 'po-line-1', quantity: 2 })])
      .mockResolvedValueOnce(emptied)
      .mockResolvedValueOnce(emptied);
    await service.followPurchaseOrder(b2bOrder, new Map([['po-line-1', 0]]));
    expect(repository.update).toHaveBeenCalledWith(
      'order-1',
      expect.objectContaining({
        status: OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT,
        cancelledAt: expect.any(Date),
      }),
    );
  });
});
