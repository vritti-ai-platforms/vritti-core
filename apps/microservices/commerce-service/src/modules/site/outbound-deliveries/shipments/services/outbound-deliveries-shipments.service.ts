import { setTimeout as wait } from 'node:timers/promises';
import { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import { DeliveryPackagesDomainService } from '@domain/delivery-packages/services/delivery-packages.service';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { CancelOutboundDeliveryShipmentDto } from '@domain/outbound-deliveries/dto/request/cancel-outbound-delivery-shipment.dto';
import type { CreateProviderShipmentDto } from '@domain/outbound-deliveries/dto/request/create-provider-outbound-delivery-shipment.dto';
import type { FindOutboundDeliveriesLabelsDto } from '@domain/outbound-deliveries/dto/request/find-outbound-deliveries-labels.dto';
import type { FindOutboundDeliveryShipmentDto } from '@domain/outbound-deliveries/dto/request/find-outbound-delivery-shipment.dto';
import type { ShipmentDeliveryAddressDto } from '@domain/outbound-deliveries/dto/request/shipment-delivery-address.dto';
import type { ShipmentStatusChangedDto } from '@domain/outbound-deliveries/dto/request/shipment-status-changed.dto';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Injectable, Logger } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import {
  type Address,
  type AddressPart,
  AddressPartValues,
  addressFormat,
  requireAddress,
} from '@vritti/api-sdk/address';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { LogisticsClientService } from '@/common/clients/logistics-client.service';
import { workspaceOf } from '@/common/clients/workspace-headers';
import {
  type DeliveryShipmentStatus,
  DeliveryShipmentStatusValues,
  deliveryShipmentStatusEnum,
  type OutboundDelivery,
} from '@/db/schema';
import { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';
import { OutboundDeliveriesStockService } from '../../packing/services/outbound-deliveries-stock.service';
import {
  chargedWeightOf,
  currentShipmentOf,
  multiPackageRefusal,
  OUTBOUND_DELIVERY_REFERENCE_TYPE,
  paymentModeOf,
  postalCodeOf,
  ShipmentPaymentModeValues,
} from '../../shipping/courier-parcels';
import {
  type LogisticsShipment,
  OutboundDeliveryShipmentDto,
} from '../../shipping/dto/entity/outbound-delivery-shipment.dto';
import { OutboundDeliveriesShippingService } from '../../shipping/services/outbound-deliveries-shipping.service';
import {
  OutboundDeliveriesLabelsDto,
  type OutboundDeliveryLabelsDto,
  OutboundDeliveryLabelsStatusValues,
} from '../dto/entity/outbound-deliveries-labels.dto';
import { OutboundDeliveryShipmentLabelsDto } from '../dto/entity/outbound-delivery-shipment-labels.dto';
import {
  type LogisticsTracking,
  OutboundDeliveryShipmentTrackingDto,
} from '../dto/entity/outbound-delivery-shipment-tracking.dto';

// How long to wait before asking a courier that limited us for labels again, each wait longer than the last
const LABEL_THROTTLE_WAITS_MS = [1_000, 2_000, 4_000];
const HTTP_TOO_MANY_REQUESTS = 429;

const COURIER_PARTS = [AddressPartValues.CITY, AddressPartValues.REGION, AddressPartValues.POSTAL_CODE] as const;

type CourierAddress = Address & { city: string; region: string; postalCode: string };

interface CourierStop {
  name: string;
  phone: string;
  address: CourierAddress;
}

@Injectable()
export class OutboundDeliveriesShipmentsService {
  private readonly logger = new Logger(OutboundDeliveriesShipmentsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly logistics: LogisticsClientService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly ordersService: OrdersDomainService,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
    private readonly packagesService: DeliveryPackagesDomainService,
    private readonly shippingService: OutboundDeliveriesShippingService,
    private readonly stockService: OutboundDeliveriesStockService,
    private readonly transportDocumentsService: TransportDocumentsService,
  ) {}

  // Books the delivery's sealed packages with one of the site's couriers, as one shipment
  async create(dto: CreateProviderShipmentDto, headers: NatsHeaders): Promise<OutboundDeliveryShipmentDto> {
    const { pickup } = dto;
    const delivery = await this.deliveriesService.findRowOrThrow(dto.deliveryId);
    if (delivery.shipmentStatus !== DeliveryShipmentStatusValues.PICKUP_PENDING) {
      throw new ConflictException({
        label: 'Not Ready For Pickup',
        detail: 'Mark the outbound delivery packed before booking a courier.',
      });
    }
    if (delivery.onHold) {
      throw new ConflictException({ label: 'Order On Hold', detail: 'Lift the hold before booking a courier.' });
    }
    await this.transportDocumentsService.assertCarried(delivery);

    const accounts = await this.shippingService.findCourierAccounts(pickup, headers);
    const account = accounts.find((candidate) => candidate.id === dto.accountId);
    if (!account) {
      throw new BadRequestException({
        label: 'Courier Not Available',
        detail: 'That courier is not enabled for this site, or its account is not verified. Pick another.',
        errors: [{ field: 'accountId', message: 'Not available here' }],
      });
    }
    if (account.providerCode !== dto.provider) {
      throw new BadRequestException({
        label: 'Wrong Courier Account',
        detail: `That account belongs to ${account.providerCode}, not ${dto.provider}. Book it with its own courier.`,
        errors: [{ field: 'accountId', message: `Not a ${dto.provider} account` }],
      });
    }

    const pickupPostalCode = postalCodeOf(pickup.address?.address.postalCode);
    if (!pickup.address || !pickupPostalCode) {
      throw new BadRequestException({
        label: 'Site Address Incomplete',
        detail: `Add the site's ${pickup.missing.join(', ')} in Vritti Cloud before booking a courier.`,
      });
    }
    const deliveryAddress = deliveryOf(delivery, dto.deliveryAddress);

    const packing = await this.packagesService.findForShipping(delivery.id);
    if (packing.sealed.length + packing.unsealedCount === 0) {
      throw new ConflictException({
        label: 'No Packages',
        detail: 'Pack the outbound delivery into a package before booking a courier.',
      });
    }
    if (packing.unsealedCount > 0) {
      throw new ConflictException({
        label: 'Packages Not Sealed',
        detail: 'Seal every package before booking a courier.',
      });
    }
    const parcelTerms = await this.parcelTermsOf(delivery);
    const paymentMode = paymentModeOf(parcelTerms.order);
    const isCod = paymentMode === ShipmentPaymentModeValues.COD;
    const refusal = packing.sealed.length > 1 ? multiPackageRefusal(account, isCod) : null;
    if (refusal) {
      throw new ConflictException({ label: 'Multi-Package Booking Unavailable', detail: refusal });
    }
    // A lone package travels with its own sizes; several travel on their summed weight, sized package by package
    const parcel = packing.sealed.length === 1 ? packing.sealed[0] : null;
    const route = { pickupPostalCode, deliveryPostalCode: deliveryAddress.address.postalCode, paymentMode };
    // The courier's price is kept with the booking; an estimate that fails gives none and the booking goes ahead
    const [previous, estimate] = await Promise.all([
      this.shippingService.findLogisticsShipments(delivery.id, headers),
      this.shippingService.estimateFor(account, route, packing.sealed, headers),
    ]);
    const charged = estimate.amount !== null && estimate.currencyCode === parcelTerms.currencyCode;

    this.logger.log(
      `logistics.shipments.create — delivery ${delivery.deliveryNumber} via ${account.providerCode}, ${packing.sealed.length} package(s)`,
    );
    const shipment = await this.logistics.send<LogisticsShipment>('logistics.shipments.create', headers, {
      accountId: account.id,
      providerCode: account.providerCode,
      legalEntityId: delivery.legalEntityId,
      siteId: delivery.siteId,
      referenceType: OUTBOUND_DELIVERY_REFERENCE_TYPE,
      referenceId: delivery.deliveryNumber,
      targetId: delivery.id,
      // One key per shipment kept: a double press books once, and a try after a cancel is a booking of its own
      idempotencyKey: `delivery:${delivery.id}:${previous.length + 1}`,
      clientOrderId: `${delivery.deliveryNumber}-${previous.length + 1}`,
      invoiceNumber: parcelTerms.invoiceNumber,
      paymentMode,
      codAmount: isCod ? parcelTerms.declaredValue.toString() : '0',
      declaredValue: parcelTerms.declaredValue.toString(),
      currency: parcelTerms.currencyCode,
      chargeAmount: charged ? minorUnitsOf(estimate.amount) : null,
      chargeTaxAmount: charged ? minorUnitsOf(estimate.taxAmount) : null,
      weightGrams: packing.sealed.reduce((sum, sealed) => sum + sealed.weightGrams, 0),
      ...(parcel?.lengthCm ? { lengthCm: parcel.lengthCm } : {}),
      ...(parcel?.widthCm ? { widthCm: parcel.widthCm } : {}),
      ...(parcel?.heightCm ? { heightCm: parcel.heightCm } : {}),
      packages: packing.sealed.map((sealed) => ({
        packageId: sealed.id,
        sequence: sealed.sequence,
        weightGrams: sealed.weightGrams,
        lengthCm: sealed.lengthCm,
        widthCm: sealed.widthCm,
        heightCm: sealed.heightCm,
        chargedWeightGrams: chargedWeightOf(sealed, account.volumetricDivisor),
      })),
      ...providerFieldsOf(dto),
      pickupAddress: pickup.address,
      deliveryAddress,
      // An undelivered parcel goes back where it came from
      returnAddress: pickup.address,
      items: parcelTerms.items,
    });
    await this.shippingService.followBooking(delivery, true);
    return OutboundDeliveryShipmentDto.from(shipment);
  }

  // Cancels the delivery's parcel at its courier, while the courier has not picked it up
  async cancel(dto: CancelOutboundDeliveryShipmentDto, headers: NatsHeaders): Promise<OutboundDeliveryShipmentDto> {
    const delivery = await this.requireDeliveryShipment(dto, headers);

    this.logger.log(`logistics.shipments.cancel — delivery ${delivery.deliveryNumber} shipment ${dto.shipmentId}`);
    const cancelled = await this.logistics.send<LogisticsShipment>('logistics.shipments.cancel', headers, {
      shipmentId: dto.shipmentId,
    });
    await this.shippingService.followBooking(delivery, false);
    return OutboundDeliveryShipmentDto.from(cancelled);
  }

  // Applies what a courier reports about a parcel to the delivery it carries, written in the delivery's own site context
  async applyCourierStatus(orgId: string, event: ShipmentStatusChangedDto): Promise<void> {
    const { shipmentId, reference, targetId, siteId, status } = event;
    // A shipment that carries something other than a delivery is not commerce's to hear about
    if (reference.type !== OUTBOUND_DELIVERY_REFERENCE_TYPE || !targetId || !siteId) return;

    // Only the delivery's current booking speaks for it: a late update for a parcel booked before a cancel moves nothing
    const shipments = await this.shippingService.findLogisticsShipments(targetId, workspaceOf(orgId));
    const current = currentShipmentOf(shipments);
    if (current?.id !== shipmentId) {
      this.logger.warn(
        `Shipment ${shipmentId} ${status} is not delivery ${reference.id}'s current booking — left alone`,
      );
      return;
    }
    if (!current.siteId || !current.legalEntityId) {
      this.logger.warn(
        `Shipment ${shipmentId} ${status} names no site and legal entity — delivery ${reference.id} left alone`,
      );
      return;
    }

    // A site writes only its own deliveries, so the delivery and its stock move under the shipment's site and legal entity
    const site = workspaceOf(orgId, { siteId: current.siteId, legalEntityId: current.legalEntityId });
    const applied =
      isOutboundDeliveryShipmentStatus(status) &&
      (await this.database.runWithRlsContext(site, () =>
        this.stockService.applyCourierStatus(targetId, status, shipmentId, current.pickupAddress.address),
      ));
    this.logger.log(
      `Shipment ${shipmentId} ${status} → delivery ${reference.id} ${applied ? 'updated' : 'left as it is'}`,
    );
  }

  // Asks the courier where each package of the order's shipment stands
  async track(
    dto: FindOutboundDeliveryShipmentDto,
    headers: NatsHeaders,
  ): Promise<OutboundDeliveryShipmentTrackingDto> {
    await this.requireDeliveryShipment(dto, headers);

    this.logger.log(`logistics.shipments.track — delivery ${dto.deliveryId} shipment ${dto.shipmentId}`);
    const tracking = await this.logistics.send<LogisticsTracking>('logistics.shipments.track', headers, {
      shipmentId: dto.shipmentId,
    });
    return OutboundDeliveryShipmentTrackingDto.from(tracking);
  }

  // Returns the link to the printable label of each package of the order's shipment, from its courier
  async labels(dto: FindOutboundDeliveryShipmentDto, headers: NatsHeaders): Promise<OutboundDeliveryShipmentLabelsDto> {
    await this.requireDeliveryShipment(dto, headers);

    this.logger.log(`logistics.shipments.labels — delivery ${dto.deliveryId} shipment ${dto.shipmentId}`);
    const answer = await this.logistics.send<OutboundDeliveryShipmentLabelsDto>('logistics.shipments.labels', headers, {
      shipmentId: dto.shipmentId,
    });
    return OutboundDeliveryShipmentLabelsDto.from(answer);
  }

  // Returns the label links of every package of each delivery's booked shipment, in the order the deliveries were
  // given, or why one has none. The couriers are asked one delivery at a time, so a long list does not set off their rate
  // limits
  async labelsForDeliveries(
    dto: FindOutboundDeliveriesLabelsDto,
    headers: NatsHeaders,
  ): Promise<OutboundDeliveriesLabelsDto> {
    const deliveries = await Promise.all(dto.deliveryIds.map((id) => this.deliveriesService.findRowOrThrow(id)));
    const labels: OutboundDeliveryLabelsDto[] = [];
    for (const delivery of deliveries) labels.push(await this.labelsOfDelivery(delivery, headers));
    return OutboundDeliveriesLabelsDto.from(labels);
  }

  // Returns the delivery the site in context holds, refused when the shipment is not one of the delivery's
  private async requireDeliveryShipment(
    dto: { deliveryId: string; shipmentId: string },
    headers: NatsHeaders,
  ): Promise<OutboundDelivery> {
    const [delivery] = await Promise.all([
      this.deliveriesService.findRowOrThrow(dto.deliveryId),
      this.shippingService.requireShipment(dto.deliveryId, dto.shipmentId, headers),
    ]);
    return delivery;
  }

  // What a courier is told a delivery carries: a sale at its order's figures, stock to one of our sites at what it is
  // transferred at, never cash on delivery
  private async parcelTermsOf(delivery: OutboundDelivery): Promise<{
    order: Awaited<ReturnType<OutboundDeliveriesShippingService['findSaleOrder']>>;
    invoiceNumber: string;
    currencyCode: string;
    declaredValue: bigint;
    items: { name: string; sku?: string; quantity: number; price: number }[];
  }> {
    const items = await this.deliveriesService.findItemRows(delivery.id);
    const order = await this.shippingService.findSaleOrder(delivery);
    if (order) {
      const lines = await this.ordersService.findItemRows(order.id);
      return {
        order,
        invoiceNumber: order.orderNumber,
        currencyCode: order.currencyCode,
        declaredValue: order.totalAmount,
        items: items.map((item) => {
          const line = lines.find((orderLine) => orderLine.id === item.orderItemId);
          if (!line)
            throw new InternalServerErrorException(`${delivery.deliveryNumber} carries a line its order doesn't.`);
          return {
            name: item.name,
            ...(item.code ? { sku: item.code } : {}),
            quantity: item.quantity,
            price: Number(line.unitPrice),
          };
        }),
      };
    }
    const terms = await this.deliveriesService.findTransferTermsOrThrow(delivery.id);
    const markup =
      terms.transferMarkupPercent === null
        ? new Decimal(1)
        : new Decimal(terms.transferMarkupPercent).dividedBy(100).plus(1);
    const value = (await this.allocationsRepository.findStockValue(delivery.id)).reduce(
      (sum, row) => sum.plus(new Decimal(row.unitCost.toString()).times(row.quantity).times(markup)),
      new Decimal(0),
    );
    const quantity = items.reduce((sum, item) => sum.plus(item.quantity), new Decimal(0));
    const perUnit = quantity.gt(0) ? value.dividedBy(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber() : 0;
    return {
      order: null,
      invoiceNumber: delivery.deliveryNumber,
      currencyCode: terms.currencyCode,
      declaredValue: BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)),
      items: items.map((item) => ({
        name: item.name,
        ...(item.code ? { sku: item.code } : {}),
        quantity: item.quantity,
        price: perUnit,
      })),
    };
  }

  // Asks the delivery's courier for its booked shipment's labels, waiting longer each time and asking again while the
  // courier limits how fast we ask
  private async labelsOfDelivery(delivery: OutboundDelivery, headers: NatsHeaders): Promise<OutboundDeliveryLabelsDto> {
    const base = { deliveryId: delivery.id, deliveryNumber: delivery.deliveryNumber };
    const shipment = currentShipmentOf(await this.shippingService.findShipments(delivery.id, headers));
    if (!shipment) return { ...base, status: OutboundDeliveryLabelsStatusValues.UNBOOKED };

    for (const waitMs of [...LABEL_THROTTLE_WAITS_MS, null]) {
      try {
        this.logger.log(`logistics.shipments.labels — delivery ${delivery.id} shipment ${shipment.id}`);
        const answer = await this.logistics.send<OutboundDeliveryShipmentLabelsDto>(
          'logistics.shipments.labels',
          headers,
          {
            shipmentId: shipment.id,
          },
        );
        if (answer.labels.length === 0) return { ...base, status: OutboundDeliveryLabelsStatusValues.UNREADABLE };
        const { labels } = OutboundDeliveryShipmentLabelsDto.from(answer);
        return { ...base, status: OutboundDeliveryLabelsStatusValues.READY, shipmentId: shipment.id, labels };
      } catch (error: unknown) {
        if (!isThrottled(error)) {
          this.logger.warn(`Courier refused the labels of shipment ${shipment.id}: ${describeRefusal(error)}`);
          return { ...base, status: OutboundDeliveryLabelsStatusValues.UNREADABLE };
        }
        if (waitMs === null) break;
        this.logger.warn(`Courier throttled the labels of shipment ${shipment.id}; asking again in ${waitMs} ms`);
        await wait(waitMs);
      }
    }
    return { ...base, status: OutboundDeliveryLabelsStatusValues.THROTTLED };
  }
}

// Returns the delivery's or staff's address with its receiver, refused while a part a courier needs is missing
function deliveryOf(
  delivery: Pick<OutboundDelivery, 'shipToAddress' | 'shipToName' | 'shipToPhone'>,
  typed: ShipmentDeliveryAddressDto | undefined,
): CourierStop {
  const given = typed?.address ?? delivery.shipToAddress;
  if (!given) {
    throw new BadRequestException({
      label: 'Delivery Address Needed',
      detail: 'The outbound delivery has no address to go to. Enter where the courier should deliver it.',
      errors: [{ field: 'deliveryAddress.address', message: 'Address is required' }],
    });
  }
  const checked = requireAddress(given, 'deliveryAddress.address');
  const courier = courierAddressOf(checked);
  const name = typed?.name || delivery.shipToName;
  const phone = typed?.phone || delivery.shipToPhone;
  const { names } = addressFormat(checked.countryCode);
  const errors = [
    ...('missing' in courier ? courier.missing : []).map((part) => ({
      field: `deliveryAddress.address.${part}`,
      message: `${names[part].label} is required`,
    })),
    ...(name ? [] : [{ field: 'deliveryAddress.name', message: 'Name is required' }]),
    ...(phone ? [] : [{ field: 'deliveryAddress.phone', message: 'Phone is required' }]),
  ];
  if (!name || !phone || 'missing' in courier) {
    throw new BadRequestException({
      label: 'Delivery Address Incomplete',
      detail: "A courier needs the receiver's name and phone, and the city, region and postal code of the address.",
      errors,
    });
  }
  return { name, phone, address: courier.address };
}

// Returns the address as a courier takes it, or the parts a courier needs that it lacks
function courierAddressOf(address: Address): { address: CourierAddress } | { missing: AddressPart[] } {
  const { city, region, postalCode } = address;
  if (city && region && postalCode) return { address: { ...address, city, region, postalCode } };
  return { missing: COURIER_PARTS.filter((part) => !address[part]) };
}

// Returns the booking fields only the chosen courier takes; a Shadowfax warehouse pickup always returns to the origin
function providerFieldsOf(dto: CreateProviderShipmentDto): Record<string, string> {
  switch (dto.provider) {
    case 'shadowfax':
      return { pickupType: dto.pickupType, returnType: dto.pickupType === 'WAREHOUSE' ? 'ORIGIN' : dto.returnType };
    case 'delhivery':
      return {
        pickupDate: dto.pickupDate,
        pickupTime: dto.pickupTime,
        ...(dto.pickupEmail ? { pickupEmail: dto.pickupEmail } : {}),
      };
  }
}

// Returns an amount as the string of minor units money crosses NATS in, or null when there is none
function minorUnitsOf(amount: number | null): string | null {
  return amount === null ? null : String(amount);
}

// Returns true when logistics' status is one a delivery's shipment can stand on
function isOutboundDeliveryShipmentStatus(status: string): status is DeliveryShipmentStatus {
  return (deliveryShipmentStatusEnum.enumValues as readonly string[]).includes(status);
}

// Returns the problem a logistics refusal carried, as it reached us over NATS
function problemOf(error: unknown): unknown {
  return error instanceof RpcException ? error.getError() : error;
}

// True for a courier's refusal to answer because we asked too often
function isThrottled(error: unknown): boolean {
  const problem = problemOf(error);
  return (
    typeof problem === 'object' && problem !== null && 'status' in problem && problem.status === HTTP_TOO_MANY_REQUESTS
  );
}

// Returns the wording of a logistics refusal, for a log line
function describeRefusal(error: unknown): string {
  const problem = problemOf(error);
  if (typeof problem === 'object' && problem !== null && 'detail' in problem && typeof problem.detail === 'string') {
    return problem.detail;
  }
  return problem instanceof Error ? problem.message : String(problem);
}
