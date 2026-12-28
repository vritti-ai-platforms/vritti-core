import type { ShopBillingChargeInput } from '@domain/customer-billing/dto/request/create-delivery-billing.dto';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import { lineAmounts, type OrderLineAmounts, weighedQuantity } from '@domain/orders/order-totals';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException, InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { formatISO } from 'date-fns';
import { type Order, type OrderItem, OrderSourceValues, type OutboundDelivery } from '@/db/schema';

// Bills a shop order as it leaves: what went at the order's own prices and tax, under the legal entity's registration for
// the site's region, or the site's own series when the legal entity holds none there
@Injectable()
export class ShopBillingService {
  private readonly logger = new Logger(ShopBillingService.name);

  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly customerBillingService: CustomerBillingDomainService,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
  ) {}

  // Raises the customer invoice for a sale's delivery: each line for the quantity packed to go, priced and taxed as the
  // order priced it, with the order's service and delivery charges and its discount; nothing is billed when nothing went.
  // A line made of one item counted in pieces of its own weight is charged by the weight that left, never above the
  // price for an online order, and the order's amounts follow
  async bill(order: Order, delivery: OutboundDelivery, siteAddress: Address): Promise<void> {
    if (order.partyId === null || order.customerName === null) {
      throw new ConflictException({
        label: 'Customer Missing',
        detail: `${order.orderNumber} doesn't name its customer, so it can't be billed.`,
      });
    }
    const items = (await this.deliveriesService.findItemRows(delivery.id)).filter((item) => item.fulfilledQuantity > 0);
    if (items.length === 0 || delivery.goodsIssuedAt === null) {
      this.logger.log(`Delivery ${delivery.deliveryNumber} left with nothing packed — no invoice raised`);
      return;
    }
    const orderLines = new Map((await this.ordersService.findItemRows(order.id)).map((line) => [line.id, line]));
    const weights = await this.weighedLines(order.id, delivery.id);
    const differences = new Map<string, OrderLineAmounts>();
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
      outboundDeliveryId: delivery.id,
      invoiceDate: formatISO(delivery.goodsIssuedAt, { representation: 'date' }),
      fiscalYearStartMonth: seller.fiscalYearStartMonth,
      currencyCode: order.currencyCode,
      // The invoice converts as its order does
      exchangeRate: order.exchangeRate,
      sellerAddress: seller.address,
      buyerAddress: order.shipmentAddress,
      createdBy: null,
      sellerRegistrationId: seller.registrationId,
      buyerLegalName: order.customerName,
      lines: items.map((item) => {
        const line = item.orderItemId === null ? undefined : orderLines.get(item.orderItemId);
        if (!line) {
          throw new InternalServerErrorException(
            `${delivery.deliveryNumber} carries a line ${order.orderNumber} doesn't.`,
          );
        }
        const usual = lineAmounts(line.unitPrice, item.fulfilledQuantity, line.taxRate);
        const weight = weights.get(item.id);
        const amounts = weight
          ? lineAmounts(
              line.unitPrice,
              weighedQuantity(item.fulfilledQuantity, weight, order.channel === OrderSourceValues.ONLINE),
              line.taxRate,
            )
          : usual;
        if (amounts.total !== usual.total) differences.set(line.id, differenceOf(line, amounts, usual));
        return {
          outboundDeliveryItemId: item.id,
          name: weight ? `${item.name} — ${weight.actual.toString()} ${weight.uomSymbol}` : item.name,
          code: item.code,
          quantity: item.fulfilledQuantity,
          unitPrice: weight ? unitPriceOf(amounts.subtotal, item.fulfilledQuantity) : line.unitPrice,
          taxableValue: amounts.subtotal,
          taxAmount: amounts.taxAmount,
        };
      }),
      charges: charges.filter((charge) => charge.amount !== 0n),
    });
    if (differences.size > 0) await this.ordersService.applyWeighedAmounts(order.id, differences);
  }

  // What each delivery line made of one item counted in pieces weighed as it left, with what one of the line usually
  // weighs
  private async weighedLines(orderId: string, deliveryId: string): Promise<Map<string, LineWeight>> {
    const components = _.groupBy(await this.ordersService.findItemComponents(orderId), 'orderItemId');
    const usualOf = new Map(
      Object.entries(components).flatMap(([orderItemId, made]) =>
        made.length === 1 && made[0].usualStockQty !== null ? [[orderItemId, made[0].usualStockQty] as const] : [],
      ),
    );
    if (usualOf.size === 0) return new Map();
    const [items, stock] = await Promise.all([
      this.deliveriesService.findItemRows(deliveryId),
      this.allocationsRepository.findShippedStock(deliveryId),
    ]);
    const orderItemOf = new Map(items.map((item) => [item.id, item.orderItemId]));
    return new Map(
      Object.entries(_.groupBy(stock, 'deliveryItemId')).flatMap(([deliveryItemId, rows]) => {
        const orderItemId = orderItemOf.get(deliveryItemId);
        const usualPiece = orderItemId ? usualOf.get(orderItemId) : undefined;
        if (usualPiece === undefined) return [];
        const actual = Decimal.sum(0, ...rows.map((row) => row.quantity));
        return [[deliveryItemId, { actual, usualPiece, uomSymbol: rows[0].uomSymbol }] as const];
      }),
    );
  }
}

// What a delivery line made of one item counted in pieces weighed, and what one of the line usually does
interface LineWeight {
  actual: Decimal;
  usualPiece: number;
  uomSymbol: string;
}

// The price of one of a quantity that comes to an amount, rounded half up
function unitPriceOf(amount: bigint, quantity: number): bigint {
  return BigInt(
    new Decimal(amount.toString()).dividedBy(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
  );
}

// How far a line charged by weight is from its usual price. An online line's tax is inside its price, so its share of the
// difference is tax
function differenceOf(
  line: Pick<OrderItem, 'taxRate' | 'taxAmount' | 'total'>,
  charged: OrderLineAmounts,
  usual: OrderLineAmounts,
): OrderLineAmounts {
  const total = charged.total - usual.total;
  const taxAmount =
    line.taxRate === 0 && line.total !== 0n
      ? BigInt(
          new Decimal(total.toString())
            .times(line.taxAmount.toString())
            .dividedBy(line.total.toString())
            .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
            .toFixed(0),
        )
      : charged.taxAmount - usual.taxAmount;
  return { subtotal: total - taxAmount, taxAmount, total };
}
