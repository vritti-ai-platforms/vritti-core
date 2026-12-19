import { setTimeout as wait } from 'node:timers/promises';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type { CancelOrderShipmentDto } from '@domain/orders/dto/request/cancel-order-shipment.dto';
import type { CreateProviderOrderShipmentDto } from '@domain/orders/dto/request/create-provider-order-shipment.dto';
import type { FindOrderShipmentDto } from '@domain/orders/dto/request/find-order-shipment.dto';
import type { FindOrdersLabelsDto } from '@domain/orders/dto/request/find-orders-labels.dto';
import type { ShipmentDeliveryAddressDto } from '@domain/orders/dto/request/shipment-delivery-address.dto';
import type { ShipmentStatusChangedDto } from '@domain/orders/dto/request/shipment-status-changed.dto';
import { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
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
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { LogisticsClientService } from '@/common/clients/logistics-client.service';
import { workspaceOf } from '@/common/clients/workspace-headers';
import { type Order, type OrderShipmentStatus, OrderShipmentStatusValues, orderShipmentStatusEnum } from '@/db/schema';
import { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';
import { OrdersStockService } from '../../packing/services/orders-stock.service';
import {
  chargedWeightOf,
  currentShipmentOf,
  multiPackageRefusal,
  ORDER_REFERENCE_TYPE,
  paymentModeOf,
  postalCodeOf,
  ShipmentPaymentModeValues,
} from '../../shipping/courier-parcels';
import { type LogisticsShipment, OrderShipmentDto } from '../../shipping/dto/entity/order-shipment.dto';
import { OrdersShippingService } from '../../shipping/services/orders-shipping.service';
import { OrderShipmentLabelsDto } from '../dto/entity/order-shipment-labels.dto';
import { type LogisticsTracking, OrderShipmentTrackingDto } from '../dto/entity/order-shipment-tracking.dto';
import { type OrderLabelsDto, OrderLabelsStatusValues, OrdersLabelsDto } from '../dto/entity/orders-labels.dto';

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
export class OrdersShipmentsService {
  private readonly logger = new Logger(OrdersShipmentsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly logistics: LogisticsClientService,
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly shippingService: OrdersShippingService,
    private readonly stockService: OrdersStockService,
    private readonly transportDocumentsService: TransportDocumentsService,
  ) {}

  // Books the order's sealed packages with one of the site's couriers, as one shipment
  async create(dto: CreateProviderOrderShipmentDto, headers: NatsHeaders): Promise<OrderShipmentDto> {
    const { pickup } = dto;
    const order = await this.shippingService.requireOrder(dto.orderId);
    if (order.shipmentStatus !== OrderShipmentStatusValues.PICKUP_PENDING) {
      throw new ConflictException({
        label: 'Not Ready For Pickup',
        detail: 'Mark the order packed before booking a courier.',
      });
    }
    if (order.onHold) {
      throw new ConflictException({ label: 'Order On Hold', detail: 'Lift the hold before booking a courier.' });
    }
    await this.transportDocumentsService.assertCarried(order);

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
    const deliveryAddress = deliveryOf(order, dto.deliveryAddress);

    const packing = await this.packagesService.findForShipping(order.id);
    if (packing.sealed.length + packing.unsealedCount === 0) {
      throw new ConflictException({
        label: 'No Packages',
        detail: 'Pack the order into a package before booking a courier.',
      });
    }
    if (packing.unsealedCount > 0) {
      throw new ConflictException({
        label: 'Packages Not Sealed',
        detail: 'Seal every package before booking a courier.',
      });
    }
    const paymentMode = paymentModeOf(order);
    const isCod = paymentMode === ShipmentPaymentModeValues.COD;
    const refusal = packing.sealed.length > 1 ? multiPackageRefusal(account, isCod) : null;
    if (refusal) {
      throw new ConflictException({ label: 'Multi-Package Booking Unavailable', detail: refusal });
    }
    // A lone package travels with its own sizes; several travel on their summed weight, sized package by package
    const parcel = packing.sealed.length === 1 ? packing.sealed[0] : null;
    const route = { pickupPostalCode, deliveryPostalCode: deliveryAddress.address.postalCode, paymentMode };
    // The courier's price is kept with the booking; an estimate that fails gives none and the booking goes ahead
    const [previous, estimate, items] = await Promise.all([
      this.shippingService.findLogisticsShipments(order.id, headers),
      this.shippingService.estimateFor(account, route, packing.sealed, headers),
      this.ordersRepository.findItemsByOrderId(order.id),
    ]);
    const charged = estimate.amount !== null && estimate.currencyCode === order.currencyCode;

    this.logger.log(
      `logistics.shipments.create — order ${order.orderNumber} via ${account.providerCode}, ${packing.sealed.length} package(s)`,
    );
    const shipment = await this.logistics.send<LogisticsShipment>('logistics.shipments.create', headers, {
      accountId: account.id,
      providerCode: account.providerCode,
      legalEntityId: order.legalEntityId,
      siteId: order.siteId,
      referenceType: ORDER_REFERENCE_TYPE,
      referenceId: order.orderNumber,
      targetId: order.id,
      // One key per shipment kept: a double press books once, and a try after a cancel is a booking of its own
      idempotencyKey: `order:${order.id}:${previous.length + 1}`,
      clientOrderId: `${order.orderNumber}-${previous.length + 1}`,
      invoiceNumber: order.orderNumber,
      paymentMode,
      codAmount: isCod ? order.totalAmount.toString() : '0',
      declaredValue: order.totalAmount.toString(),
      currency: order.currencyCode,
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
      items: items.map((item) => ({
        name: item.name,
        ...(item.code ? { sku: item.code } : {}),
        quantity: item.quantity,
        price: Number(item.unitPrice),
      })),
    });
    await this.shippingService.followBooking(order, true);
    return OrderShipmentDto.from(shipment);
  }

  // Cancels the order's parcel at its courier, while the courier has not picked it up
  async cancel(dto: CancelOrderShipmentDto, headers: NatsHeaders): Promise<OrderShipmentDto> {
    const order = await this.requireOrderShipment(dto, headers);

    this.logger.log(`logistics.shipments.cancel — order ${order.orderNumber} shipment ${dto.shipmentId}`);
    const cancelled = await this.logistics.send<LogisticsShipment>('logistics.shipments.cancel', headers, {
      shipmentId: dto.shipmentId,
    });
    await this.shippingService.followBooking(order, false);
    return OrderShipmentDto.from(cancelled);
  }

  // Applies what a courier reports about a parcel to the order it carries, written in the order's own site context
  async applyCourierStatus(orgId: string, event: ShipmentStatusChangedDto): Promise<void> {
    const { shipmentId, reference, targetId, siteId, status } = event;
    // A shipment that carries something other than an order is not commerce's to hear about
    if (reference.type !== ORDER_REFERENCE_TYPE || !targetId || !siteId) return;

    // Only the order's current booking speaks for it: a late update for a parcel booked before a cancel moves nothing
    const shipments = await this.shippingService.findLogisticsShipments(targetId, workspaceOf(orgId));
    const current = currentShipmentOf(shipments);
    if (current?.id !== shipmentId) {
      this.logger.warn(`Shipment ${shipmentId} ${status} is not order ${reference.id}'s current booking — left alone`);
      return;
    }
    if (!current.siteId || !current.legalEntityId) {
      this.logger.warn(
        `Shipment ${shipmentId} ${status} names no site and legal entity — order ${reference.id} left alone`,
      );
      return;
    }

    // A site writes only its own orders, so the order and its stock move under the shipment's site and legal entity
    const site = workspaceOf(orgId, { siteId: current.siteId, legalEntityId: current.legalEntityId });
    const applied =
      isOrderShipmentStatus(status) &&
      (await this.database.runWithRlsContext(site, () =>
        this.stockService.applyCourierStatus(targetId, status, shipmentId, current.pickupAddress.address),
      ));
    this.logger.log(
      `Shipment ${shipmentId} ${status} → order ${reference.id} ${applied ? 'updated' : 'left as it is'}`,
    );
  }

  // Asks the courier where each package of the order's shipment stands
  async track(dto: FindOrderShipmentDto, headers: NatsHeaders): Promise<OrderShipmentTrackingDto> {
    await this.requireOrderShipment(dto, headers);

    this.logger.log(`logistics.shipments.track — order ${dto.orderId} shipment ${dto.shipmentId}`);
    const tracking = await this.logistics.send<LogisticsTracking>('logistics.shipments.track', headers, {
      shipmentId: dto.shipmentId,
    });
    return OrderShipmentTrackingDto.from(tracking);
  }

  // Returns the link to the printable label of each package of the order's shipment, from its courier
  async labels(dto: FindOrderShipmentDto, headers: NatsHeaders): Promise<OrderShipmentLabelsDto> {
    await this.requireOrderShipment(dto, headers);

    this.logger.log(`logistics.shipments.labels — order ${dto.orderId} shipment ${dto.shipmentId}`);
    const answer = await this.logistics.send<OrderShipmentLabelsDto>('logistics.shipments.labels', headers, {
      shipmentId: dto.shipmentId,
    });
    return OrderShipmentLabelsDto.from(answer);
  }

  // Returns the label links of every package of each order's booked shipment, in the order the orders were given, or
  // why an order has none. The couriers are asked one order at a time, so a long list does not set off their rate limits
  async labelsForOrders(dto: FindOrdersLabelsDto, headers: NatsHeaders): Promise<OrdersLabelsDto> {
    const orders = await Promise.all(dto.orderIds.map((orderId) => this.shippingService.requireOrder(orderId)));
    const labels: OrderLabelsDto[] = [];
    for (const order of orders) labels.push(await this.labelsOfOrder(order, headers));
    return OrdersLabelsDto.from(labels);
  }

  // Returns the order the site in context holds, refused when the shipment is not one of the order's
  private async requireOrderShipment(
    dto: { orderId: string; shipmentId: string },
    headers: NatsHeaders,
  ): Promise<Order> {
    const [order] = await Promise.all([
      this.shippingService.requireOrder(dto.orderId),
      this.shippingService.requireShipment(dto.orderId, dto.shipmentId, headers),
    ]);
    return order;
  }

  // Asks the order's courier for its booked shipment's labels, waiting longer each time and asking again while the
  // courier limits how fast we ask
  private async labelsOfOrder(order: Order, headers: NatsHeaders): Promise<OrderLabelsDto> {
    const base = { orderId: order.id, orderNumber: order.orderNumber };
    const shipment = currentShipmentOf(await this.shippingService.findShipments(order.id, headers));
    if (!shipment) return { ...base, status: OrderLabelsStatusValues.UNBOOKED };

    for (const waitMs of [...LABEL_THROTTLE_WAITS_MS, null]) {
      try {
        this.logger.log(`logistics.shipments.labels — order ${order.id} shipment ${shipment.id}`);
        const answer = await this.logistics.send<OrderShipmentLabelsDto>('logistics.shipments.labels', headers, {
          shipmentId: shipment.id,
        });
        if (answer.labels.length === 0) return { ...base, status: OrderLabelsStatusValues.UNREADABLE };
        const { labels } = OrderShipmentLabelsDto.from(answer);
        return { ...base, status: OrderLabelsStatusValues.READY, shipmentId: shipment.id, labels };
      } catch (error: unknown) {
        if (!isThrottled(error)) {
          this.logger.warn(`Courier refused the labels of shipment ${shipment.id}: ${describeRefusal(error)}`);
          return { ...base, status: OrderLabelsStatusValues.UNREADABLE };
        }
        if (waitMs === null) break;
        this.logger.warn(`Courier throttled the labels of shipment ${shipment.id}; asking again in ${waitMs} ms`);
        await wait(waitMs);
      }
    }
    return { ...base, status: OrderLabelsStatusValues.THROTTLED };
  }
}

// Returns the order's or staff's delivery address with its receiver, refused while a part a courier needs is missing
function deliveryOf(
  order: Pick<Order, 'shipmentAddress' | 'customerName' | 'customerPhone'>,
  typed: ShipmentDeliveryAddressDto | undefined,
): CourierStop {
  const given = typed?.address ?? order.shipmentAddress;
  if (!given) {
    throw new BadRequestException({
      label: 'Delivery Address Needed',
      detail: 'The order has no delivery address. Enter where the courier should deliver it.',
      errors: [{ field: 'deliveryAddress.address', message: 'Address is required' }],
    });
  }
  const checked = requireAddress(given, 'deliveryAddress.address');
  const courier = courierAddressOf(checked);
  const name = typed?.name || order.customerName;
  const phone = typed?.phone || order.customerPhone;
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
function providerFieldsOf(dto: CreateProviderOrderShipmentDto): Record<string, string> {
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

// Returns true when logistics' status is one an order's shipment can stand on
function isOrderShipmentStatus(status: string): status is OrderShipmentStatus {
  return (orderShipmentStatusEnum.enumValues as readonly string[]).includes(status);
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
