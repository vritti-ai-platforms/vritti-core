import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import type { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { OutboundDeliveryItemRow } from '@domain/outbound-deliveries/repositories/outbound-deliveries.repository';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { Order, OrderItem, OutboundDelivery } from '@/db/schema';
import { ShopBillingService } from './shop-billing.service';

const siteAddress = { countryCode: 'IN', line1: '1 Main Road', city: 'Hyderabad', region: 'Telangana' };

const order = {
  id: 'order-1',
  orderNumber: 'ORD-1',
  siteId: 'site-1',
  legalEntityId: 'le-1',
  partyId: 'party-buyer',
  customerName: 'Asha Rao',
  shipmentAddress: { countryCode: 'IN', line1: '9 Lake View', region: 'Telangana' },
  currencyCode: 'INR',
  serviceCharge: 0n,
  deliveryCharge: 4000n,
  discountAmount: 1000n,
} as Order;

const delivery = {
  id: 'delivery-1',
  deliveryNumber: 'DLV-1',
  goodsIssuedAt: new Date('2026-12-19T06:00:00Z'),
} as OutboundDelivery;

interface Line {
  id: string;
  quantity: number;
  fulfilledQuantity: number;
  unitPrice: bigint;
  taxRate: number;
}

function item(overrides: Partial<Line>): Line {
  return { id: 'item-1', quantity: 3, fulfilledQuantity: 3, unitPrice: 10000n, taxRate: 12, ...overrides };
}

// The line is made of one item counted in pieces, one usually so heavy, that left weighing so much
interface Weighed {
  usualStockQty: number;
  quantity: number;
}

function serviceWith(lines: Line[], registrationId: string | null, weighed?: Weighed) {
  const orderLines = lines.map(
    (line) =>
      ({
        id: line.id,
        name: 'Paracetamol 500',
        code: 'para-500',
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        taxRate: line.taxRate,
        taxAmount: 0n,
        total: 0n,
      }) as OrderItem,
  );
  const deliveryLines = lines.map(
    (line) =>
      ({
        id: `delivery-${line.id}`,
        orderItemId: line.id,
        name: 'Paracetamol 500',
        code: 'para-500',
        quantity: line.quantity,
        fulfilledQuantity: line.fulfilledQuantity,
      }) as OutboundDeliveryItemRow,
  );
  const createForShopDelivery = jest.fn().mockResolvedValue({ id: 'bill-1' });
  const findLegalEntitySeller = jest.fn().mockResolvedValue({
    partyId: 'party-le',
    fiscalYearStartMonth: 4,
    registrationId,
    address: { countryCode: 'IN', line1: 'HQ', region: 'Telangana' },
  });
  const applyWeighedAmounts = jest.fn();
  const service = new ShopBillingService(
    {
      findItemRows: jest.fn().mockResolvedValue(orderLines),
      findItemComponents: jest
        .fn()
        .mockResolvedValue(
          lines.map((line) => ({ orderItemId: line.id, usualStockQty: weighed ? weighed.usualStockQty : null })),
        ),
      applyWeighedAmounts,
    } as unknown as OrdersDomainService,
    { findItemRows: jest.fn().mockResolvedValue(deliveryLines) } as unknown as OutboundDeliveriesDomainService,
    { findLegalEntitySeller } as unknown as PartiesDomainService,
    { createForShopDelivery } as unknown as CustomerBillingDomainService,
    {
      findShippedStock: jest
        .fn()
        .mockResolvedValue(
          weighed ? [{ deliveryItemId: 'delivery-item-1', quantity: weighed.quantity, uomSymbol: 'kg' }] : [],
        ),
    } as unknown as DeliveryAllocationsDomainRepository,
  );
  return { service, createForShopDelivery, findLegalEntitySeller, applyWeighedAmounts };
}

describe('ShopBillingService', () => {
  it("bills what went at the order's prices and tax, with its charges and discount, under the region's registration", async () => {
    const { service, createForShopDelivery, findLegalEntitySeller } = serviceWith(
      [item({}), item({ id: 'item-2', quantity: 2, fulfilledQuantity: 1, unitPrice: 5000n, taxRate: 5 })],
      'reg-ts',
    );

    await service.bill(order, delivery, siteAddress);

    expect(findLegalEntitySeller).toHaveBeenCalledWith('le-1', siteAddress);
    expect(createForShopDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        partyId: 'party-buyer',
        outboundDeliveryId: 'delivery-1',
        invoiceDate: '2026-12-19',
        fiscalYearStartMonth: 4,
        sellerRegistrationId: 'reg-ts',
        sellerAddress: { countryCode: 'IN', line1: 'HQ', region: 'Telangana' },
        buyerLegalName: 'Asha Rao',
        lines: [
          expect.objectContaining({
            outboundDeliveryItemId: 'delivery-item-1',
            quantity: 3,
            taxableValue: 30000n,
            taxAmount: 3600n,
          }),
          expect.objectContaining({
            outboundDeliveryItemId: 'delivery-item-2',
            quantity: 1,
            taxableValue: 5000n,
            taxAmount: 250n,
          }),
        ],
        charges: [
          { name: 'Delivery Charge', amount: 4000n },
          { name: 'Discount', amount: -1000n },
        ],
      }),
    );
  });

  it('charges cheese wheels by what they weighed, and brings the order to it', async () => {
    const { service, createForShopDelivery, applyWeighedAmounts } = serviceWith(
      [item({ quantity: 8, fulfilledQuantity: 8, unitPrice: 927000n, taxRate: 0 })],
      'reg-ts',
      { usualStockQty: 10.3, quantity: 82.537 },
    );

    await service.bill({ ...order, channel: 'STAFF' }, delivery, siteAddress);

    // 82.537 kg at 900.00 a kg
    expect(createForShopDelivery.mock.calls[0][0].lines[0]).toMatchObject({
      name: 'Paracetamol 500 — 82.537 kg',
      quantity: 8,
      unitPrice: 928541n,
      taxableValue: 7428330n,
    });
    expect(applyWeighedAmounts).toHaveBeenCalledWith(
      'order-1',
      new Map([['item-1', { subtotal: 12330n, taxAmount: 0n, total: 12330n }]]),
    );
  });

  it('never charges an online order more than its price, and less when it weighed less', async () => {
    const line = item({ quantity: 8, fulfilledQuantity: 8, unitPrice: 927000n, taxRate: 0 });
    const heavier = serviceWith([line], 'reg-ts', { usualStockQty: 10.3, quantity: 82.537 });
    await heavier.service.bill({ ...order, channel: 'ONLINE' }, delivery, siteAddress);
    expect(heavier.createForShopDelivery.mock.calls[0][0].lines[0].taxableValue).toBe(7416000n);
    expect(heavier.applyWeighedAmounts).not.toHaveBeenCalled();

    const lighter = serviceWith([line], 'reg-ts', { usualStockQty: 10.3, quantity: 81.4 });
    await lighter.service.bill({ ...order, channel: 'ONLINE' }, delivery, siteAddress);
    expect(lighter.createForShopDelivery.mock.calls[0][0].lines[0].taxableValue).toBe(7326000n);
    expect(lighter.applyWeighedAmounts).toHaveBeenCalledWith(
      'order-1',
      new Map([['item-1', { subtotal: -90000n, taxAmount: 0n, total: -90000n }]]),
    );
  });

  it('bills under no registration where the legal entity holds none for the region', async () => {
    const { service, createForShopDelivery } = serviceWith([item({})], null);

    await service.bill(order, delivery, siteAddress);

    expect(createForShopDelivery).toHaveBeenCalledWith(expect.objectContaining({ sellerRegistrationId: null }));
  });

  it('raises no invoice when nothing went', async () => {
    const { service, createForShopDelivery, findLegalEntitySeller } = serviceWith(
      [item({ fulfilledQuantity: 0 })],
      'reg-ts',
    );

    await service.bill(order, delivery, siteAddress);

    expect(findLegalEntitySeller).not.toHaveBeenCalled();
    expect(createForShopDelivery).not.toHaveBeenCalled();
  });

  it('refuses an order that no longer names its customer', async () => {
    const { service } = serviceWith([item({})], 'reg-ts');

    await expect(service.bill({ ...order, partyId: null }, delivery, siteAddress)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Customer Missing' }),
    });
  });
});
