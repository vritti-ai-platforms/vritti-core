import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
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

function serviceWith(lines: Line[], registrationId: string | null) {
  const orderLines = lines.map(
    (line) =>
      ({
        id: line.id,
        name: 'Paracetamol 500',
        code: 'para-500',
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        taxRate: line.taxRate,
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
  const service = new ShopBillingService(
    { findItemRows: jest.fn().mockResolvedValue(orderLines) } as unknown as OrdersDomainService,
    { findItemRows: jest.fn().mockResolvedValue(deliveryLines) } as unknown as OutboundDeliveriesDomainService,
    { findLegalEntitySeller } as unknown as PartiesDomainService,
    { createForShopDelivery } as unknown as CustomerBillingDomainService,
  );
  return { service, createForShopDelivery, findLegalEntitySeller };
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
