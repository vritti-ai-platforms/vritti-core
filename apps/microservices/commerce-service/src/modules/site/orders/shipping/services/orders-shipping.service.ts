import type { OrderShippingPackageDto } from '@domain/order-packages/dto/entity/order-shipping-packing.dto';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type { FindOrderShippingDto } from '@domain/orders/dto/request/find-order-shipping.dto';
import type { OrderPickupDto } from '@domain/orders/dto/request/order-pickup.dto';
import { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
import { Injectable, Logger } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { LogisticsClientService } from '@/common/clients/logistics-client.service';
import { type Order, OrderStatusValues } from '@/db/schema';
import { OrdersStockService } from '../../packing/services/orders-stock.service';
import {
  chargedWeightOf,
  currentShipmentOf,
  type EstimateRoute,
  multiPackageRefusal,
  paymentModeOf,
  postalCodeOf,
  ShipmentPaymentModeValues,
} from '../courier-parcels';
import { type LogisticsShipment, OrderShipmentDto } from '../dto/entity/order-shipment.dto';
import {
  type LogisticsCourierAccount,
  OrderCourierOptionDto,
  type OrderShippingDto,
} from '../dto/entity/order-shipping.dto';
import type {
  LogisticsEstimate,
  OrderCourierEstimateDto,
  OrderShippingEstimatesDto,
} from '../dto/entity/order-shipping-estimates.dto';

const DEFAULT_ESTIMATE_CURRENCY = 'INR';

const PER_PACKAGE = 'PER_PACKAGE';

@Injectable()
export class OrdersShippingService {
  private readonly logger = new Logger(OrdersShippingService.name);

  constructor(
    private readonly logistics: LogisticsClientService,
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly stockService: OrdersStockService,
  ) {}

  // Moves the order to ready for pickup once a courier is booked and back once the booking is off; a failure is logged
  async followBooking(order: Pick<Order, 'id' | 'orderNumber' | 'status'>, booked: boolean): Promise<void> {
    const from = booked ? OrderStatusValues.SHIPMENT_PENDING : OrderStatusValues.READY_FOR_PICKUP;
    if (order.status !== from) return;
    const status = booked ? OrderStatusValues.READY_FOR_PICKUP : OrderStatusValues.SHIPMENT_PENDING;
    // The booking stands even when this move fails: the next read of the order's shipping makes the move again
    try {
      await this.stockService.updateStatus(order.id, status);
      this.logger.log(`Order ${order.orderNumber} ${from} → ${status}, following its courier booking`);
    } catch (error: unknown) {
      this.logger.warn(
        `Order ${order.orderNumber} could not follow its courier booking to ${status}: ${messageOf(error)}`,
      );
    }
  }

  // Returns the couriers the order's site ships with, where they collect from, and the order's shipments so far
  async find(dto: FindOrderShippingDto, headers: NatsHeaders): Promise<OrderShippingDto> {
    const [accounts, shipments, order] = await Promise.all([
      this.findCourierAccounts(dto.pickup, headers),
      this.findShipments(dto.orderId, headers),
      this.requireOrder(dto.orderId),
    ]);
    // Repairs an order whose status did not follow its booking, or its booking's cancel, when that was made
    await this.followBooking(order, currentShipmentOf(shipments) !== undefined);
    return {
      couriers: accounts.map(OrderCourierOptionDto.from),
      pickupAddress: dto.pickup.address,
      pickupMissing: dto.pickup.missing,
      shipments,
    };
  }

  // Prices the order's sealed packages with each of the site's couriers; one courier down never hides the others
  async estimates(dto: FindOrderShippingDto, headers: NatsHeaders): Promise<OrderShippingEstimatesDto> {
    const [order, packing] = await Promise.all([
      this.requireOrder(dto.orderId),
      this.packagesService.findForShipping(dto.orderId),
    ]);
    const pickupPostalCode = postalCodeOf(dto.pickup.postalCode);
    const deliveryPostalCode = postalCodeOf(order.shipmentAddress?.postalCode);
    const paymentMode = paymentModeOf(order);
    const base = {
      pickupPostalCode,
      deliveryPostalCode,
      paymentMode,
      packages: packing.sealed,
      unsealedCount: packing.unsealedCount,
    };
    if (!pickupPostalCode || !deliveryPostalCode || packing.unsealedCount > 0 || packing.sealed.length === 0) {
      return { ...base, estimates: [] };
    }

    const accounts = await this.findCourierAccounts(dto.pickup, headers);
    const route = { pickupPostalCode, deliveryPostalCode, paymentMode };
    const estimates = await Promise.all(
      accounts.map((account) => this.estimateFor(account, route, packing.sealed, headers)),
    );
    return { ...base, estimates };
  }

  // Returns the order, refused when the site in context holds no such order
  async requireOrder(orderId: string): Promise<Order> {
    const order = await this.ordersRepository.findById(orderId);
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  // Returns the active courier accounts the pickup's site ships with, in the order its settings list them
  async findCourierAccounts(pickup: OrderPickupDto, headers: NatsHeaders): Promise<LogisticsCourierAccount[]> {
    return this.logistics.send<LogisticsCourierAccount[]>('logistics.couriers.forSite', headers, {
      siteId: pickup.siteId,
      legalEntityId: pickup.legalEntityId,
    });
  }

  // Returns every shipment opened for the order as logistics keeps it, newest first
  async findLogisticsShipments(orderId: string, headers: NatsHeaders): Promise<LogisticsShipment[]> {
    return this.logistics.send<LogisticsShipment[]>('logistics.shipments.listByTarget', headers, { targetId: orderId });
  }

  // Returns every shipment opened for the order, newest first
  async findShipments(orderId: string, headers: NatsHeaders): Promise<OrderShipmentDto[]> {
    return (await this.findLogisticsShipments(orderId, headers)).map(OrderShipmentDto.from);
  }

  // Returns one shipment of the order, refused when the order has no such shipment
  async requireShipment(orderId: string, shipmentId: string, headers: NatsHeaders): Promise<OrderShipmentDto> {
    const shipment = (await this.findShipments(orderId, headers)).find((candidate) => candidate.id === shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found for this order.');
    return shipment;
  }

  // Prices the order's sealed packages with one courier on the account's pricing basis; no price when it fails
  async estimateFor(
    account: LogisticsCourierAccount,
    route: EstimateRoute,
    packages: OrderShippingPackageDto[],
    headers: NatsHeaders,
  ): Promise<OrderCourierEstimateDto> {
    const charged = packages.map((parcel) => ({
      packageId: parcel.id,
      sequence: parcel.sequence,
      chargedWeightGrams: chargedWeightOf(parcel, account.volumetricDivisor),
    }));
    const chargedWeightGrams = charged.reduce((sum, parcel) => sum + parcel.chargedWeightGrams, 0);
    const parcels =
      account.pricingBasis === PER_PACKAGE ? charged : [{ packageId: null, sequence: null, chargedWeightGrams }];
    const multiPackageReason =
      packages.length > 1 ? multiPackageRefusal(account, route.paymentMode === ShipmentPaymentModeValues.COD) : null;
    const base = {
      accountId: account.id,
      pricingBasis: account.pricingBasis,
      volumetricDivisor: account.volumetricDivisor,
      packageCount: packages.length,
      chargedWeightGrams,
      bookingKind: packages.length > 1 ? 'MULTI_PACKAGE' : 'SINGLE',
    };

    try {
      const answers = await Promise.all(
        parcels.map((parcel) =>
          this.logistics.send<LogisticsEstimate>('logistics.providers.estimateCharge', headers, {
            accountId: account.id,
            ...route,
            weightGrams: parcel.chargedWeightGrams,
          }),
        ),
      );
      const status = answers.some((answer) => !answer.serviceable)
        ? 'NOT_SERVICEABLE'
        : answers.some((answer) => answer.amount === null)
          ? 'UNAVAILABLE'
          : 'ESTIMATED';
      const estimated = status === 'ESTIMATED';
      const taxKnown = answers.every((answer) => answer.taxAmount !== null);
      const notBookableReason =
        multiPackageReason ??
        (status === 'NOT_SERVICEABLE' ? notServiceableReason(account.label, route, answers) : null);
      return {
        ...base,
        status,
        amount: estimated ? answers.reduce((sum, answer) => sum + (answer.amount ?? 0), 0) : null,
        taxAmount: estimated && taxKnown ? answers.reduce((sum, answer) => sum + (answer.taxAmount ?? 0), 0) : null,
        currencyCode: answers[0]?.currency ?? DEFAULT_ESTIMATE_CURRENCY,
        bookable: notBookableReason === null,
        notBookableReason,
        lines: parcels.map((parcel, index) => ({ ...parcel, amount: freightOf(answers[index]) })),
      };
    } catch (error: unknown) {
      this.logger.warn(
        `logistics.providers.estimateCharge — ${account.providerCode} gave no estimate :: ${messageOf(error)}`,
      );
      return {
        ...base,
        status: 'UNAVAILABLE',
        amount: null,
        taxAmount: null,
        currencyCode: DEFAULT_ESTIMATE_CURRENCY,
        bookable: multiPackageReason === null,
        notBookableReason: multiPackageReason,
        lines: parcels.map((parcel) => ({ ...parcel, amount: null })),
      };
    }
  }
}

// Returns the freight inside a courier's answer, without its tax; null when it gave no price
function freightOf(answer: LogisticsEstimate): number | null {
  if (!answer.serviceable || answer.amount === null) return null;
  return answer.amount - (answer.taxAmount ?? 0);
}

// Returns which end of the route the courier does not serve, as a sentence; the first refusal decides
function notServiceableReason(courier: string, route: EstimateRoute, answers: LogisticsEstimate[]): string {
  const refusal = answers.find((answer) => !answer.serviceable);
  return refusal?.unserviceable === 'PICKUP'
    ? `${courier} does not pick up from ${route.pickupPostalCode}.`
    : `${courier} does not deliver to ${route.deliveryPostalCode}.`;
}

// Returns what went wrong, for a log line
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
