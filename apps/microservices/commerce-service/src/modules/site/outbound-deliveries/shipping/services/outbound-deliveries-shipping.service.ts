import type { OrderShippingPackageDto } from '@domain/delivery-packages/dto/entity/delivery-shipping-packing.dto';
import { DeliveryPackagesDomainService } from '@domain/delivery-packages/services/delivery-packages.service';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { FindOutboundDeliveryShippingDto } from '@domain/outbound-deliveries/dto/request/find-outbound-delivery-shipping.dto';
import type { OutboundDeliveryPickupDto } from '@domain/outbound-deliveries/dto/request/outbound-delivery-pickup.dto';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Injectable, Logger } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { LogisticsClientService } from '@/common/clients/logistics-client.service';
import {
  type Order,
  type OutboundDelivery,
  OutboundDeliveryKindValues,
  OutboundDeliveryStatusValues,
} from '@/db/schema';
import {
  chargedWeightOf,
  currentShipmentOf,
  type EstimateRoute,
  multiPackageRefusal,
  paymentModeOf,
  postalCodeOf,
  ShipmentPaymentModeValues,
} from '../courier-parcels';
import { type LogisticsShipment, OutboundDeliveryShipmentDto } from '../dto/entity/outbound-delivery-shipment.dto';
import {
  type LogisticsCourierAccount,
  OutboundDeliveryCourierOptionDto,
  type OutboundDeliveryShippingDto,
} from '../dto/entity/outbound-delivery-shipping.dto';
import type {
  LogisticsEstimate,
  OutboundDeliveryCourierEstimateDto,
  OutboundDeliveryShippingEstimatesDto,
} from '../dto/entity/outbound-delivery-shipping-estimates.dto';

const DEFAULT_ESTIMATE_CURRENCY = 'INR';

const PER_PACKAGE = 'PER_PACKAGE';

@Injectable()
export class OutboundDeliveriesShippingService {
  private readonly logger = new Logger(OutboundDeliveriesShippingService.name);

  constructor(
    private readonly logistics: LogisticsClientService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly packagesService: DeliveryPackagesDomainService,
    private readonly ordersService: OrdersDomainService,
  ) {}

  // Moves the delivery to ready for pickup once a courier is booked and back once the booking is off; a failure is
  // logged
  async followBooking(
    delivery: Pick<OutboundDelivery, 'id' | 'deliveryNumber' | 'status'>,
    booked: boolean,
  ): Promise<void> {
    const from = booked ? OutboundDeliveryStatusValues.PACKED : OutboundDeliveryStatusValues.READY_FOR_PICKUP;
    if (delivery.status !== from) return;
    const status = booked ? OutboundDeliveryStatusValues.READY_FOR_PICKUP : OutboundDeliveryStatusValues.PACKED;
    // The booking stands even when this move fails: the next read of the delivery's shipping makes the move again
    try {
      await this.deliveriesService.updateStatus(delivery.id, status);
      this.logger.log(`Delivery ${delivery.deliveryNumber} ${from} → ${status}, following its courier booking`);
    } catch (error: unknown) {
      this.logger.warn(
        `Outbound delivery ${delivery.deliveryNumber} could not follow its courier booking to ${status}: ${messageOf(error)}`,
      );
    }
  }

  // Returns the couriers the delivery's site ships with, where they collect from, and its shipments so far
  async find(dto: FindOutboundDeliveryShippingDto, headers: NatsHeaders): Promise<OutboundDeliveryShippingDto> {
    const [accounts, shipments, delivery] = await Promise.all([
      this.findCourierAccounts(dto.pickup, headers),
      this.findShipments(dto.deliveryId, headers),
      this.deliveriesService.findRowOrThrow(dto.deliveryId),
    ]);
    // Repairs a delivery whose status did not follow its booking, or its booking's cancel, when that was made
    await this.followBooking(delivery, currentShipmentOf(shipments) !== undefined);
    return {
      couriers: accounts.map(OutboundDeliveryCourierOptionDto.from),
      pickupAddress: dto.pickup.address,
      pickupMissing: dto.pickup.missing,
      shipments,
    };
  }

  // Prices the delivery's sealed packages with each of the site's couriers; one courier down never hides the others
  async estimates(
    dto: FindOutboundDeliveryShippingDto,
    headers: NatsHeaders,
  ): Promise<OutboundDeliveryShippingEstimatesDto> {
    const [delivery, packing] = await Promise.all([
      this.deliveriesService.findRowOrThrow(dto.deliveryId),
      this.packagesService.findForShipping(dto.deliveryId),
    ]);
    const pickupPostalCode = postalCodeOf(dto.pickup.postalCode);
    const deliveryPostalCode = postalCodeOf(delivery.shipToAddress?.postalCode);
    const paymentMode = paymentModeOf(await this.findSaleOrder(delivery));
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

  // The order a sale's delivery carries; none for a delivery to one of our sites
  async findSaleOrder(delivery: OutboundDelivery): Promise<Order | null> {
    if (delivery.kind !== OutboundDeliveryKindValues.SALE) return null;
    const [orderId] = await this.deliveriesService.findOrderIds(delivery.id);
    if (!orderId) throw new NotFoundException(`${delivery.deliveryNumber} carries no order.`);
    return this.ordersService.findRowOrThrow(orderId);
  }

  // Returns the active courier accounts the pickup's site ships with, in the order its settings list them
  async findCourierAccounts(
    pickup: OutboundDeliveryPickupDto,
    headers: NatsHeaders,
  ): Promise<LogisticsCourierAccount[]> {
    return this.logistics.send<LogisticsCourierAccount[]>('logistics.couriers.forSite', headers, {
      siteId: pickup.siteId,
      legalEntityId: pickup.legalEntityId,
    });
  }

  // Returns every shipment opened for the delivery as logistics keeps it, newest first
  async findLogisticsShipments(deliveryId: string, headers: NatsHeaders): Promise<LogisticsShipment[]> {
    return this.logistics.send<LogisticsShipment[]>('logistics.shipments.listByTarget', headers, {
      targetId: deliveryId,
    });
  }

  // Returns every shipment opened for the delivery, newest first
  async findShipments(deliveryId: string, headers: NatsHeaders): Promise<OutboundDeliveryShipmentDto[]> {
    return (await this.findLogisticsShipments(deliveryId, headers)).map(OutboundDeliveryShipmentDto.from);
  }

  // Returns one shipment of the delivery, refused when the delivery has no such shipment
  async requireShipment(
    deliveryId: string,
    shipmentId: string,
    headers: NatsHeaders,
  ): Promise<OutboundDeliveryShipmentDto> {
    const shipment = (await this.findShipments(deliveryId, headers)).find((candidate) => candidate.id === shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found for this delivery.');
    return shipment;
  }

  // Prices the delivery's sealed packages with one courier on the account's pricing basis; no price when it fails
  async estimateFor(
    account: LogisticsCourierAccount,
    route: EstimateRoute,
    packages: OrderShippingPackageDto[],
    headers: NatsHeaders,
  ): Promise<OutboundDeliveryCourierEstimateDto> {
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
