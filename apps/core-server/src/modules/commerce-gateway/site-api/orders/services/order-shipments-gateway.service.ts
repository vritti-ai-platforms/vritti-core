import type { CreateOrderShipmentDto } from '@commerce/orders/dto/request/create-order-shipment.dto';
import type { OrderAddressDto } from '@commerce/orders/dto/request/order-address.dto';
import type { OrderDetailResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type {
  OrderCourierEstimateDto,
  OrderCourierOptionDto,
  OrderShipmentResponseDto,
  OrderShippingEstimatesResponseDto,
  OrderShippingResponseDto,
  ShipmentAddressResponseDto,
} from '@commerce/orders/dto/response/order-shipping-response.dto';
import { LogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/entity/logistics-provider-account.dto';
import { LogisticsProviderAccountStatusValues } from '@domain/logistics-provider-account/logistics-provider-account-status';
import { LogisticsProviderAccountDomainRepository } from '@domain/logistics-provider-account/repositories/logistics-provider-account.repository';
import { LogisticsProviderAccountDomainService } from '@domain/logistics-provider-account/services/logistics-provider-account.service';
import { LogisticsProviderAssignmentDomainService } from '@domain/logistics-provider-assignment/services/logistics-provider-assignment.service';
import type { SiteDto } from '@domain/site/dto/entity/site.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';

// What logistics-service answers for a shipment; its timestamps arrive as ISO strings
type LogisticsShipment = OrderShipmentResponseDto & { reference: { type: string; id: string } };

// The reference type an order's shipments are filed under at logistics
const ORDER_REFERENCE_TYPE = 'order';

// The shipment status an order waits for its courier in
const READY_FOR_PICKUP = 'PICKUP_PENDING';

// The order status while a packed order has no courier booked, and the one once it has
const ORDER_SHIPMENT_PENDING = 'SHIPMENT_PENDING';
const ORDER_READY_FOR_PICKUP = 'READY_FOR_PICKUP';

// The shipment status of a booking that was called off, which leaves the order free to book again
const SHIPMENT_CANCELLED = 'CANCELLED';

// The weight couriers are asked to price while nobody has weighed the parcel
const DEFAULT_ESTIMATE_WEIGHT_GRAMS = 500;

// What a courier answers when asked to price a parcel; amounts in minor units
interface LogisticsEstimate {
  serviceable: boolean;
  amount: number | null;
  taxAmount: number | null;
  currency: string;
}

const PINCODE = /^\d{6}$/;

// The parts of a site's address a courier needs to collect from it
const PICKUP_FIELDS = ['address', 'city', 'state', 'pincode', 'phone'] as const;

// The parts of the customer's address a courier needs to deliver to it
const DELIVERY_FIELDS = [
  ['line1', 'Address'],
  ['city', 'City'],
  ['state', 'State'],
  ['pincode', 'Pincode'],
  ['phone', 'Phone'],
] as const;

// Books an order's parcel with a courier and calls it off. The couriers are the ones the order's site ships with, the
// pickup address is the site's own, and the delivery address is the order's
@Injectable()
export class OrderShipmentsGatewayService {
  private readonly logger = new Logger(OrderShipmentsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteService: SiteDomainService,
    private readonly assignmentService: LogisticsProviderAssignmentDomainService,
    private readonly accountService: LogisticsProviderAccountDomainService,
    private readonly accountRepository: LogisticsProviderAccountDomainRepository,
  ) {}

  // What the order page needs to book a courier: the couriers the site ships with, where the parcel is collected
  // from, and the order's shipments so far
  async getShipping(orderId: string, siteId: string): Promise<OrderShippingResponseDto> {
    const site = await this.siteService.findById(siteId);
    const [couriers, shipments, order] = await Promise.all([
      this.couriersFor(site),
      this.listShipments(orderId),
      this.findOrder(orderId),
    ]);
    // Repairs an order whose status did not follow its booking, or its booking's cancel, when that was made
    await this.followBooking(order, hasLiveShipment(shipments));
    const pickup = pickupOf(site);
    return { couriers, pickupAddress: pickup.address, pickupMissing: pickup.missing, shipments };
  }

  // What each of the site's couriers would charge to carry the order, from the site's pincode to the order's shipment
  // pincode. Half a kilo is priced until a weight is given. A courier that fails to answer is listed without a price,
  // so one courier down never hides the others
  async getShippingEstimates(
    orderId: string,
    siteId: string,
    weightGrams?: number,
  ): Promise<OrderShippingEstimatesResponseDto> {
    const [order, site] = await Promise.all([this.findOrder(orderId), this.siteService.findById(siteId)]);
    const pickupPincode = pincodeOf(site.metadata?.pincode);
    const deliveryPincode = pincodeOf(order.shipmentAddress?.pincode);
    const paymentMode = order.paymentStatus === 'COD' ? 'COD' : 'PREPAID';
    const weight = weightGrams ?? DEFAULT_ESTIMATE_WEIGHT_GRAMS;
    const base = { weightGrams: weight, isDefaultWeight: weightGrams === undefined, pickupPincode, deliveryPincode };
    if (!pickupPincode || !deliveryPincode) return { ...base, paymentMode, estimates: [] };

    const couriers = await this.couriersFor(site);
    const estimates = await Promise.all(
      couriers.map((courier) =>
        this.estimateFor(courier, { pickupPincode, deliveryPincode, weightGrams: weight, paymentMode }),
      ),
    );
    return { ...base, paymentMode, estimates };
  }

  // Books the order's parcel with one of the site's couriers. The order must be packed and waiting for its courier,
  // with no other shipment booked. A refusal by the courier is an error carrying its reason, and books nothing
  async createShipment(
    orderId: string,
    siteId: string,
    dto: CreateOrderShipmentDto,
  ): Promise<OrderShipmentResponseDto> {
    const [order, site] = await Promise.all([this.findOrder(orderId), this.siteService.findById(siteId)]);
    if (order.shipmentStatus !== READY_FOR_PICKUP) {
      throw new ConflictException({
        label: 'Not Ready For Pickup',
        detail: 'Mark the order packed before booking a courier.',
      });
    }
    if (order.onHold) {
      throw new ConflictException({ label: 'Order On Hold', detail: 'Lift the hold before booking a courier.' });
    }

    const courier = (await this.couriersFor(site)).find((option) => option.accountId === dto.accountId);
    if (!courier) {
      throw new BadRequestException({
        label: 'Courier Not Available',
        detail: 'That courier is not enabled for this site, or its account is not verified. Pick another.',
        errors: [{ field: 'accountId', message: 'Not available here' }],
      });
    }

    const pickup = pickupOf(site);
    if (!pickup.address) {
      throw new BadRequestException({
        label: 'Site Address Incomplete',
        detail: `Add the site's ${pickup.missing.join(', ')} in Vritti Cloud before booking a courier.`,
      });
    }
    const deliveryAddress = deliveryOf(order, dto.deliveryAddress);
    const account = await this.accountService.requireById(courier.accountId);
    const previous = await this.listShipments(orderId);

    this.logger.log(`logistics.shipments.create — order ${order.orderNumber} via ${courier.providerCode}`);
    const isCod = order.paymentStatus === 'COD';
    const shipment = await this.nats.send<LogisticsShipment>('logistics', 'logistics.shipments.create', {
      accountId: account.id,
      providerCode: account.providerCode,
      mode: account.mode,
      credentials: this.accountService.decryptCredentials(account),
      legalEntityId: site.legalEntityId,
      siteId: site.id,
      referenceType: ORDER_REFERENCE_TYPE,
      referenceId: order.orderNumber,
      targetId: order.id,
      // One key per shipment kept: a double press books once, and a try after a cancel is a booking of its own
      idempotencyKey: `order:${order.id}:${previous.length + 1}`,
      invoiceNumber: order.orderNumber,
      paymentMode: isCod ? 'COD' : 'PREPAID',
      codAmount: isCod ? order.totalAmount : '0',
      declaredValue: order.totalAmount,
      currency: order.currencyCode,
      weightGrams: dto.weightGrams,
      ...(dto.lengthCm ? { lengthCm: dto.lengthCm } : {}),
      ...(dto.widthCm ? { widthCm: dto.widthCm } : {}),
      ...(dto.heightCm ? { heightCm: dto.heightCm } : {}),
      ...(dto.pickupDate ? { pickupDate: dto.pickupDate } : {}),
      ...(dto.pickupTime ? { pickupTime: dto.pickupTime } : {}),
      ...(dto.pickupEmail ? { pickupEmail: dto.pickupEmail } : {}),
      pickupAddress: pickup.address,
      deliveryAddress,
      // An undelivered parcel goes back where it came from
      returnAddress: pickup.address,
      items: order.items.map((item) => ({ name: item.name, quantity: item.quantity, price: Number(item.unitPrice) })),
    });
    await this.followBooking(order, true);
    return toShipmentResponse(shipment);
  }

  // Cancels the order's parcel at its courier, while the courier has not picked it up
  async cancelShipment(orderId: string, shipmentId: string): Promise<OrderShipmentResponseDto> {
    const shipment = (await this.listShipments(orderId)).find((candidate) => candidate.id === shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found for this order.');
    const account = await this.accountService.requireById(shipment.accountId);

    this.logger.log(`logistics.shipments.cancel — order ${orderId} shipment ${shipmentId}`);
    const cancelled = await this.nats.send<LogisticsShipment>('logistics', 'logistics.shipments.cancel', {
      shipmentId,
      credentials: this.accountService.decryptCredentials(account),
    });
    await this.followBooking(await this.findOrder(orderId), false);
    return toShipmentResponse(cancelled);
  }

  // Keeps the order's status in step with its booking: ready for pickup once a courier is booked, back to shipment
  // pending once the booking is called off. The courier and commerce are two systems, so the booking can succeed and
  // this move fail. The booking stands either way: a failure here is only logged, and the next read of the order's
  // shipping makes the move again
  private async followBooking(order: OrderDetailResponseDto, booked: boolean): Promise<void> {
    const from = booked ? ORDER_SHIPMENT_PENDING : ORDER_READY_FOR_PICKUP;
    if (order.status !== from) return;
    const status = booked ? ORDER_READY_FOR_PICKUP : ORDER_SHIPMENT_PENDING;
    try {
      await this.nats.send('commerce', 'site.orders.updateStatus', { id: order.id, status });
      this.logger.log(`Order ${order.orderNumber} ${from} → ${status}, following its courier booking`);
    } catch (error: unknown) {
      this.logger.warn(
        `Order ${order.orderNumber} could not follow its courier booking to ${status}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // The couriers the site ships with whose account is verified, in the order the site's settings list them
  private async couriersFor(site: SiteDto): Promise<OrderCourierOptionDto[]> {
    const assignments = await this.assignmentService.effectiveForSite(site.id, site.legalEntityId);
    if (assignments.length === 0) return [];
    const accounts = await this.accountRepository.findAllDetails();
    return assignments.flatMap((assignment) => {
      const row = accounts.find((account) => account.id === assignment.logisticsProviderAccountId);
      if (!row) return [];
      const account = LogisticsProviderAccountDto.from(row);
      if (account.status !== LogisticsProviderAccountStatusValues.ACTIVE) return [];
      return [
        {
          accountId: account.id,
          providerCode: account.providerCode,
          label: account.label,
          mode: account.mode,
          logoLightUrl: account.logoLightUrl,
          logoDarkUrl: account.logoDarkUrl,
        },
      ];
    });
  }

  // One courier's price for the parcel; without a price when the courier cannot be reached or refuses to say
  private async estimateFor(
    courier: OrderCourierOptionDto,
    parcel: { pickupPincode: string; deliveryPincode: string; weightGrams: number; paymentMode: string },
  ): Promise<OrderCourierEstimateDto> {
    try {
      const account = await this.accountService.requireById(courier.accountId);
      const estimate = await this.nats.send<LogisticsEstimate>('logistics', 'logistics.providers.estimateCharge', {
        providerCode: account.providerCode,
        mode: account.mode,
        credentials: this.accountService.decryptCredentials(account),
        ...parcel,
      });
      const status = !estimate.serviceable ? 'NOT_SERVICEABLE' : estimate.amount === null ? 'UNAVAILABLE' : 'ESTIMATED';
      return {
        accountId: courier.accountId,
        status,
        amount: status === 'ESTIMATED' ? estimate.amount : null,
        taxAmount: status === 'ESTIMATED' ? estimate.taxAmount : null,
        currencyCode: estimate.currency,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`logistics.providers.estimateCharge — ${courier.providerCode} gave no estimate :: ${reason}`);
      return {
        accountId: courier.accountId,
        status: 'UNAVAILABLE',
        amount: null,
        taxAmount: null,
        currencyCode: 'INR',
      };
    }
  }

  // Every shipment opened for the order, newest first
  private async listShipments(orderId: string): Promise<OrderShipmentResponseDto[]> {
    const shipments = await this.nats.send<LogisticsShipment[]>('logistics', 'logistics.shipments.listByTarget', {
      targetId: orderId,
    });
    return shipments.map(toShipmentResponse);
  }

  // The order, from commerce
  private findOrder(orderId: string): Promise<OrderDetailResponseDto> {
    return this.nats.send<OrderDetailResponseDto>('commerce', 'site.orders.findById', { id: orderId });
  }
}

// The site as a pickup address, or the parts of its address still missing
function pickupOf(site: SiteDto): { address: ShipmentAddressResponseDto | null; missing: string[] } {
  const metadata = site.metadata ?? {};
  const missing = PICKUP_FIELDS.filter((field) => !metadata[field]?.trim());
  if (missing.length > 0) return { address: null, missing: [...missing] };
  return {
    address: {
      name: site.name,
      phone: metadata.phone as string,
      line1: metadata.address as string,
      city: metadata.city as string,
      state: metadata.state as string,
      pincode: metadata.pincode as string,
      country: isCountryCode(metadata.country) ? metadata.country : 'IN',
    },
    missing: [],
  };
}

// The order's shipment address with what staff filled in on top, refused while a part a courier needs is missing
function deliveryOf(order: OrderDetailResponseDto, typed: OrderAddressDto | undefined): ShipmentAddressResponseDto {
  const saved = order.shipmentAddress;
  const merged = {
    name: typed?.name || saved?.name || order.customerName || '',
    phone: typed?.phone || saved?.phone || order.customerPhone || '',
    line1: typed?.line1 || saved?.line1 || '',
    line2: typed?.line2 || saved?.line2 || '',
    city: typed?.city || saved?.city || '',
    state: typed?.state || saved?.state || '',
    pincode: typed?.pincode || saved?.pincode || '',
    country: typed?.country || saved?.country || 'IN',
  };
  const missing = DELIVERY_FIELDS.filter(([field]) => !merged[field]);
  if (missing.length > 0 || !merged.name) {
    throw new BadRequestException({
      label: 'Delivery Address Incomplete',
      detail: `A courier needs the customer's ${[...missing.map(([, label]) => label.toLowerCase()), ...(merged.name ? [] : ['name'])].join(', ')}.`,
      errors: missing.map(([field, label]) => ({ field: `deliveryAddress.${field}`, message: `${label} is required` })),
    });
  }
  const { line2, ...rest } = merged;
  return line2 ? { ...rest, line2 } : rest;
}

// True when the order has a shipment booked or on its way
function hasLiveShipment(shipments: OrderShipmentResponseDto[]): boolean {
  return shipments.some((shipment) => shipment.status !== SHIPMENT_CANCELLED);
}

// A six-digit pincode, or null when the value is not one
function pincodeOf(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return PINCODE.test(trimmed) ? trimmed : null;
}

function isCountryCode(value: string | undefined): value is string {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value);
}

// The part of a logistics shipment the order page shows
function toShipmentResponse(shipment: LogisticsShipment): OrderShipmentResponseDto {
  return {
    id: shipment.id,
    accountId: shipment.accountId,
    providerCode: shipment.providerCode,
    mode: shipment.mode,
    status: shipment.status,
    awbNumber: shipment.awbNumber,
    paymentMode: shipment.paymentMode,
    codAmount: shipment.codAmount,
    weightGrams: shipment.weightGrams,
    pickupAddress: shipment.pickupAddress,
    deliveryAddress: shipment.deliveryAddress,
    labelUrl: shipment.labelUrl,
    trackingUrl: shipment.trackingUrl,
    remarks: shipment.remarks,
    expectedDeliveryAt: shipment.expectedDeliveryAt,
    bookedAt: shipment.bookedAt,
    cancelledAt: shipment.cancelledAt,
    createdAt: shipment.createdAt,
    events: shipment.events,
  };
}
