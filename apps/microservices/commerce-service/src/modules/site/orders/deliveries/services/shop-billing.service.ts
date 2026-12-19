import type { ShopBillingChargeInput } from '@domain/customer-billing/dto/request/create-delivery-billing.dto';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { lineAmounts } from '@domain/orders/order-totals';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { formatISO } from 'date-fns';
import type { Order, OrderDelivery } from '@/db/schema';

// Bills a shop order as it leaves: what went at the order's own prices and tax, under the legal entity's registration for
// the site's region, or the site's own series when the legal entity holds none there
@Injectable()
export class ShopBillingService {
  private readonly logger = new Logger(ShopBillingService.name);

  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly customerBillingService: CustomerBillingDomainService,
  ) {}

  // Raises the customer invoice for a delivery: each line for the quantity packed to go, priced and taxed as the order
  // priced it, with the order's service and delivery charges and its discount; nothing is billed when nothing went
  async bill(order: Order, delivery: OrderDelivery, siteAddress: Address): Promise<void> {
    if (order.partyId === null || order.customerName === null) {
      throw new ConflictException({
        label: 'Customer Missing',
        detail: `${order.orderNumber} doesn't name its customer, so it can't be billed.`,
      });
    }
    const items = (await this.ordersService.findItemRows(order.id)).filter((item) => item.fulfilledQuantity > 0);
    if (items.length === 0) {
      this.logger.log(`Order ${order.orderNumber} left with nothing packed — no invoice raised`);
      return;
    }
    const seller = await this.partiesService.findLegalEntitySeller(order.legalEntityId, siteAddress);
    const charges: ShopBillingChargeInput[] = [
      { name: 'Service Charge', amount: order.serviceCharge },
      { name: 'Delivery Charge', amount: order.deliveryCharge },
      { name: 'Discount', amount: -order.discountAmount },
    ];

    await this.customerBillingService.createForShopDelivery({
      siteId: order.siteId,
      legalEntityId: order.legalEntityId,
      partyId: order.partyId,
      orderId: order.id,
      orderDeliveryId: delivery.id,
      invoiceDate: formatISO(delivery.handedOverAt, { representation: 'date' }),
      fiscalYearStartMonth: seller.fiscalYearStartMonth,
      currencyCode: order.currencyCode,
      sellerAddress: seller.address,
      buyerAddress: order.shipmentAddress,
      createdBy: null,
      sellerRegistrationId: seller.registrationId,
      buyerLegalName: order.customerName,
      lines: items.map((item) => {
        const amounts = lineAmounts(item.unitPrice, item.fulfilledQuantity, item.taxRate);
        return {
          orderItemId: item.id,
          name: item.name,
          code: item.code,
          quantity: item.fulfilledQuantity,
          unitPrice: item.unitPrice,
          taxableValue: amounts.subtotal,
          taxAmount: amounts.taxAmount,
        };
      }),
      charges: charges.filter((charge) => charge.amount !== 0n),
    });
  }
}
