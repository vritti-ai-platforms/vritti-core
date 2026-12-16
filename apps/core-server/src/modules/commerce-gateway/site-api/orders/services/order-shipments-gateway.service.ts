import type { CreateProviderOrderShipmentDto } from '@commerce/orders/dto/request/create-provider-order-shipment.dto';
import type { ShipmentDeliveryAddressDto } from '@commerce/orders/dto/request/shipment-delivery-address.dto';
import type { OrderPickListResponseDto } from '@commerce/orders/dto/response/order-pick-list-response.dto';
import type { OrderDetailResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type {
  OrderShipmentLabelsResponseDto,
  OrderShipmentTrackingResponseDto,
} from '@commerce/orders/dto/response/order-shipment-tracking-response.dto';
import type {
  OrderCourierEstimateDto,
  OrderCourierOptionDto,
  OrderShipmentPackageResponseDto,
  OrderShipmentResponseDto,
  OrderShippingEstimatesResponseDto,
  OrderShippingPackageDto,
  OrderShippingResponseDto,
  ShipmentEventResponseDto,
} from '@commerce/orders/dto/response/order-shipping-response.dto';
import type { LogisticsProviderAccountDetail } from '@domain/logistics-provider-account/repositories/logistics-provider-account.repository';
import { LogisticsProviderAccountDomainService } from '@domain/logistics-provider-account/services/logistics-provider-account.service';
import type { SiteDto } from '@domain/site/dto/entity/site.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import {
  type Address,
  type AddressPart,
  AddressPartValues,
  addressFormat,
  requireAddress,
} from '@vritti/api-sdk/address';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { degrees, PDFDocument } from 'pdf-lib';
import { LogisticsPricingBasisValues } from '@/db/schema';
import { SiteCourierAccountsService } from '@/modules/logistics-gateway/couriers/services/site-courier-accounts.service';
import { postalCodeOf } from '@/modules/logistics-gateway/postal-code';

const LABEL_FETCH_TIMEOUT_MS = 15_000;
const LABEL_MAX_BYTES = 10 * 1024 * 1024;
// 3.94 × 5.91 in, the thermal label every package label prints on, in PDF points
const LABEL_PAGE_SIZE: [number, number] = [3.94 * 72, 5.91 * 72];

type LogisticsShipmentEvent = Omit<ShipmentEventResponseDto, 'packageSequence'> & { packageSequence?: number | null };

type LogisticsShipmentPackage = Omit<OrderShipmentPackageResponseDto, 'status' | 'statusAt'> & {
  status?: string;
  statusAt?: string | null;
};

type LogisticsShipment = Omit<
  OrderShipmentResponseDto,
  'packages' | 'events' | 'charge' | 'chargeTax' | 'pickedUpAt' | 'deliveredAt' | 'lastCourierUpdateAt'
> & {
  packages?: LogisticsShipmentPackage[];
  events: LogisticsShipmentEvent[];
  reference: { type: string; id: string };
  currency: string;
  chargeAmount?: string | null;
  chargeTaxAmount?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  lastProviderUpdateAt?: string | null;
};

type LogisticsTracking = Omit<OrderShipmentTrackingResponseDto, 'packages' | 'lastCourierUpdateAt'> & {
  lastProviderUpdateAt?: string | null;
  packages: (Omit<OrderShipmentTrackingResponseDto['packages'][number], 'events'> & {
    events: LogisticsShipmentEvent[];
  })[];
};

// The reference type an order's shipments are filed under at logistics
const ORDER_REFERENCE_TYPE = 'order';

// The shipment status an order waits for its courier in
const READY_FOR_PICKUP = 'PICKUP_PENDING';

// The order status while a packed order has no courier booked, and the one once it has
const ORDER_SHIPMENT_PENDING = 'SHIPMENT_PENDING';
const ORDER_READY_FOR_PICKUP = 'READY_FOR_PICKUP';

// The shipment status of a booking that was called off, which leaves the order free to book again
const SHIPMENT_CANCELLED = 'CANCELLED';

const DEFAULT_ESTIMATE_CURRENCY = 'INR';

const MULTI_PACKAGE_COD_PROVIDERS = ['delhivery'];

const MULTI_PACKAGE_NOT_ENABLED = 'Multi-package booking is not enabled for this courier yet.';
const MULTI_PACKAGE_PREPAID_ONLY = 'Multi-package booking with this courier takes prepaid orders only for now.';

// What a courier answers when asked to price a parcel; amounts in minor units
interface LogisticsEstimate {
  serviceable: boolean;
  unserviceable?: 'PICKUP' | 'DELIVERY' | null;
  amount: number | null;
  taxAmount: number | null;
  currency: string;
}

interface OrderPacking {
  sealed: OrderShippingPackageDto[];
  unsealedCount: number;
}

interface EstimateRoute {
  pickupPostalCode: string;
  deliveryPostalCode: string;
  paymentMode: string;
}

const MINOR_UNITS = /^\d+$/;

// The parts of an address a courier needs beyond those its country requires
const COURIER_PARTS = [AddressPartValues.CITY, AddressPartValues.REGION, AddressPartValues.POSTAL_CODE] as const;

// An address a courier can collect from or deliver to
type CourierAddress = Address & { city: string; region: string; postalCode: string };

// A pickup or delivery as it is booked: who is there and where
interface CourierStop {
  name: string;
  phone: string;
  address: CourierAddress;
}

// Books an order's sealed packages with a courier and calls it off. The couriers are the ones the order's site ships with, the
// pickup address is the site's own, and the delivery address is the order's
@Injectable()
export class OrderShipmentsGatewayService {
  private readonly logger = new Logger(OrderShipmentsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteService: SiteDomainService,
    private readonly courierAccounts: SiteCourierAccountsService,
    private readonly accountService: LogisticsProviderAccountDomainService,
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

  // Prices the order's sealed packages with each of the site's couriers; one courier down never hides the others
  async getShippingEstimates(orderId: string, siteId: string): Promise<OrderShippingEstimatesResponseDto> {
    const [order, site, packing] = await Promise.all([
      this.findOrder(orderId),
      this.siteService.findById(siteId),
      this.findPacking(orderId),
    ]);
    const pickupPostalCode = postalCodeOf(site.address?.postalCode);
    const deliveryPostalCode = postalCodeOf(order.shipmentAddress?.postalCode);
    const paymentMode = order.paymentStatus === 'COD' ? 'COD' : 'PREPAID';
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

    const accounts = await this.courierAccountsFor(site);
    const route = { pickupPostalCode, deliveryPostalCode, paymentMode };
    const estimates = await Promise.all(accounts.map((account) => this.estimateFor(account, route, packing.sealed)));
    return { ...base, estimates };
  }

  // Books the order's sealed packages with one of the site's couriers, as one shipment
  async createShipment(
    orderId: string,
    siteId: string,
    dto: CreateProviderOrderShipmentDto,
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

    const account = (await this.courierAccountsFor(site)).find((candidate) => candidate.id === dto.accountId);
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

    const pickup = pickupOf(site);
    if (!pickup.address) {
      throw new BadRequestException({
        label: 'Site Address Incomplete',
        detail: `Add the site's ${pickup.missing.join(', ')} in Vritti Cloud before booking a courier.`,
      });
    }
    const deliveryAddress = deliveryOf(order, dto.deliveryAddress);

    const packing = await this.findPacking(orderId);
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
    const isCod = order.paymentStatus === 'COD';
    const refusal = packing.sealed.length > 1 ? multiPackageRefusal(account, isCod) : null;
    if (refusal) {
      throw new ConflictException({ label: 'Multi-Package Booking Unavailable', detail: refusal });
    }
    // A lone package travels with its own sizes; several travel on their summed weight, sized package by package
    const parcel = packing.sealed.length === 1 ? packing.sealed[0] : null;
    const paymentMode = isCod ? 'COD' : 'PREPAID';
    const route = {
      pickupPostalCode: pickup.address.address.postalCode,
      deliveryPostalCode: deliveryAddress.address.postalCode,
      paymentMode,
    };
    // The courier's price is kept with the booking; an estimate that fails gives none and the booking goes ahead
    const [previous, estimate] = await Promise.all([
      this.listShipments(orderId),
      this.estimateFor(account, route, packing.sealed),
    ]);
    const charged = estimate.amount !== null && estimate.currencyCode === order.currencyCode;

    this.logger.log(
      `logistics.shipments.create — order ${order.orderNumber} via ${account.providerCode}, ${packing.sealed.length} package(s)`,
    );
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
      clientOrderId: `${order.orderNumber}-${previous.length + 1}`,
      invoiceNumber: order.orderNumber,
      paymentMode,
      codAmount: isCod ? order.totalAmount : '0',
      declaredValue: order.totalAmount,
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
      items: order.items.map((item) => ({
        name: item.name,
        ...(item.code ? { sku: item.code } : {}),
        quantity: item.quantity,
        price: Number(item.unitPrice),
      })),
    });
    await this.followBooking(order, true);
    return toShipmentResponse(shipment);
  }

  // Cancels the order's parcel at its courier, while the courier has not picked it up
  async cancelShipment(orderId: string, shipmentId: string): Promise<OrderShipmentResponseDto> {
    const shipment = await this.requireShipment(orderId, shipmentId);
    const account = await this.accountService.requireById(shipment.accountId);

    this.logger.log(`logistics.shipments.cancel — order ${orderId} shipment ${shipmentId}`);
    const cancelled = await this.nats.send<LogisticsShipment>('logistics', 'logistics.shipments.cancel', {
      shipmentId,
      credentials: this.accountService.decryptCredentials(account),
    });
    await this.followBooking(await this.findOrder(orderId), false);
    return toShipmentResponse(cancelled);
  }

  // Asks the courier where each package of the order's shipment stands
  async getShipmentTracking(orderId: string, shipmentId: string): Promise<OrderShipmentTrackingResponseDto> {
    const shipment = await this.requireShipment(orderId, shipmentId);
    const account = await this.accountService.requireById(shipment.accountId);

    this.logger.log(`logistics.shipments.track — order ${orderId} shipment ${shipmentId}`);
    const tracking = await this.nats.send<LogisticsTracking>('logistics', 'logistics.shipments.track', {
      shipmentId,
      credentials: this.accountService.decryptCredentials(account),
    });
    return toTrackingResponse(tracking);
  }

  // Returns the printable label of each package of the order's shipment, from its courier
  async getShipmentLabels(orderId: string, shipmentId: string): Promise<OrderShipmentLabelsResponseDto> {
    const shipment = await this.requireShipment(orderId, shipmentId);
    const account = await this.accountService.requireById(shipment.accountId);

    this.logger.log(`logistics.shipments.labels — order ${orderId} shipment ${shipmentId}`);
    const answer = await this.nats.send<OrderShipmentLabelsResponseDto>('logistics', 'logistics.shipments.labels', {
      shipmentId,
      credentials: this.accountService.decryptCredentials(account),
    });
    return {
      labels: answer.labels.map((label) => ({
        packageId: label.packageId,
        sequence: label.sequence,
        awbNumber: label.awbNumber,
        url: label.url,
      })),
    };
  }

  // Reads one package's label file from the courier's link, so the browser gets it from us as a PDF
  async getShipmentLabelFile(
    orderId: string,
    shipmentId: string,
    sequence: number,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const { labels } = await this.getShipmentLabels(orderId, shipmentId);
    const label = labels.length === 1 ? labels[0] : labels.find((candidate) => candidate.sequence === sequence);
    const unavailable = new BadRequestException({
      label: 'Labels Unavailable',
      detail: `The courier gave no label for package ${sequence}. Try again in a few minutes.`,
    });
    if (!label?.url.startsWith('https://')) throw unavailable;

    const response = await fetch(label.url, { signal: AbortSignal.timeout(LABEL_FETCH_TIMEOUT_MS) }).catch(() => null);
    if (!response?.ok) {
      this.logger.warn(`Label file of shipment ${shipmentId} package ${sequence} could not be read from the courier`);
      throw unavailable;
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0 || buffer.length > LABEL_MAX_BYTES) throw unavailable;
    return { buffer: await this.fitToLabelPage(buffer, shipmentId), filename: `label-${label.awbNumber}.pdf` };
  }

  // Redraws the first page of a courier's label on one 3.94 × 5.91 in page, turned upright and scaled to fit, leaving out
  // any page its layout spilled onto; a file that is not a readable PDF is passed on as the courier sent it
  private async fitToLabelPage(buffer: Buffer, shipmentId: string): Promise<Buffer> {
    try {
      const source = await PDFDocument.load(buffer);
      const fitted = await PDFDocument.create();
      const [pageWidth, pageHeight] = LABEL_PAGE_SIZE;
      const [page] = await fitted.embedPages([source.getPage(0)]);
      const landscape = page.width > page.height;
      const width = landscape ? page.height : page.width;
      const height = landscape ? page.width : page.height;
      const scale = Math.min(pageWidth / width, pageHeight / height);
      const x = (pageWidth - width * scale) / 2;
      const y = (pageHeight - height * scale) / 2;
      fitted.addPage(LABEL_PAGE_SIZE).drawPage(page, {
        x: landscape ? x + width * scale : x,
        y,
        xScale: scale,
        yScale: scale,
        rotate: degrees(landscape ? 90 : 0),
      });
      if (source.getPageCount() > 1) {
        this.logger.log(`Label file of shipment ${shipmentId} kept 1 of ${source.getPageCount()} pages`);
      }
      return Buffer.from(await fitted.save());
    } catch (error: unknown) {
      this.logger.warn(
        `Label file of shipment ${shipmentId} could not be resized: ${error instanceof Error ? error.message : String(error)}`,
      );
      return buffer;
    }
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
    const accounts = await this.courierAccountsFor(site);
    return accounts.map((account) => ({
      accountId: account.id,
      providerCode: account.providerCode,
      label: account.label,
      mode: account.mode,
      logoLightUrl: account.logoLightUrl ?? null,
      logoDarkUrl: account.logoDarkUrl ?? null,
    }));
  }

  // Returns the verified accounts behind the site's couriers, in the order the site's settings list them
  private courierAccountsFor(site: SiteDto): Promise<LogisticsProviderAccountDetail[]> {
    return this.courierAccounts.findActiveForSite(site);
  }

  // Prices the order's sealed packages with one courier on the account's pricing basis; no price when it fails
  private async estimateFor(
    account: LogisticsProviderAccountDetail,
    route: EstimateRoute,
    packages: OrderShippingPackageDto[],
  ): Promise<OrderCourierEstimateDto> {
    const charged = packages.map((parcel) => ({
      packageId: parcel.id,
      sequence: parcel.sequence,
      chargedWeightGrams: chargedWeightOf(parcel, account.volumetricDivisor),
    }));
    const chargedWeightGrams = charged.reduce((sum, parcel) => sum + parcel.chargedWeightGrams, 0);
    const parcels =
      account.pricingBasis === LogisticsPricingBasisValues.PER_PACKAGE
        ? charged
        : [{ packageId: null, sequence: null, chargedWeightGrams }];
    const multiPackageReason = packages.length > 1 ? multiPackageRefusal(account, route.paymentMode === 'COD') : null;
    const base = {
      accountId: account.id,
      pricingBasis: account.pricingBasis,
      volumetricDivisor: account.volumetricDivisor,
      packageCount: packages.length,
      chargedWeightGrams,
      bookingKind: packages.length > 1 ? 'MULTI_PACKAGE' : 'SINGLE',
    };

    try {
      const credentials = this.accountService.decryptCredentials(account);
      const answers = await Promise.all(
        parcels.map((parcel) =>
          this.nats.send<LogisticsEstimate>('logistics', 'logistics.providers.estimateCharge', {
            providerCode: account.providerCode,
            mode: account.mode,
            credentials,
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
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`logistics.providers.estimateCharge — ${account.providerCode} gave no estimate :: ${reason}`);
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

  // Every shipment opened for the order, newest first
  private async listShipments(orderId: string): Promise<OrderShipmentResponseDto[]> {
    const shipments = await this.nats.send<LogisticsShipment[]>('logistics', 'logistics.shipments.listByTarget', {
      targetId: orderId,
    });
    return shipments.map(toShipmentResponse);
  }

  // Returns one shipment of the order, refused when the order has no such shipment
  private async requireShipment(orderId: string, shipmentId: string): Promise<OrderShipmentResponseDto> {
    const shipment = (await this.listShipments(orderId)).find((candidate) => candidate.id === shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found for this order.');
    return shipment;
  }

  // The order, from commerce
  private findOrder(orderId: string): Promise<OrderDetailResponseDto> {
    return this.nats.send<OrderDetailResponseDto>('commerce', 'site.orders.findById', { id: orderId });
  }

  // Reads the order's packages from commerce's pick list: the sealed ones by sequence, and how many are still open
  private async findPacking(orderId: string): Promise<OrderPacking> {
    const pickList = await this.nats.send<OrderPickListResponseDto>('commerce', 'site.orders.pickList', {
      id: orderId,
    });
    const packages = pickList.packages ?? [];
    const sealed = packages
      .filter((parcel) => parcel.sealedAt !== null)
      .sort((a, b) => a.sequence - b.sequence)
      .map((parcel) => ({
        id: parcel.id,
        sequence: parcel.sequence,
        weightGrams: parcel.weightGrams ?? 0,
        lengthCm: wholeCmOf(parcel.length),
        widthCm: wholeCmOf(parcel.width),
        heightCm: wholeCmOf(parcel.height),
      }));
    return { sealed, unsealedCount: packages.length - sealed.length };
  }
}

// The site as a pickup address, or the parts of its address still missing, named as its country names them
function pickupOf(site: SiteDto): { address: CourierStop | null; missing: string[] } {
  const phone = site.metadata?.phone?.trim();
  const phoneMissing = phone ? [] : ['phone'];
  if (!site.address) return { address: null, missing: ['address', ...phoneMissing] };
  const { names } = addressFormat(site.address.countryCode);
  const courier = courierAddressOf(site.address);
  if ('missing' in courier)
    return { address: null, missing: [...courier.missing.map((part) => names[part].noun), ...phoneMissing] };
  if (!phone) return { address: null, missing: phoneMissing };
  return { address: { name: site.name, phone, address: courier.address }, missing: [] };
}

// The order's shipment address, or the one staff typed in its place, checked against its country and refused while
// a part a courier needs is missing; the receiver is the customer unless staff named another
function deliveryOf(order: OrderDetailResponseDto, typed: ShipmentDeliveryAddressDto | undefined): CourierStop {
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

// The address as a courier takes it, or the parts a courier needs that it lacks
function courierAddressOf(address: Address): { address: CourierAddress } | { missing: AddressPart[] } {
  const { city, region, postalCode } = address;
  if (city && region && postalCode) return { address: { ...address, city, region, postalCode } };
  return { missing: COURIER_PARTS.filter((part) => !address[part]) };
}

// Rounds a size up to whole centimetres, which is what couriers take; null when it is not set
function wholeCmOf(value: number | null | undefined): number | null {
  return value == null ? null : Math.ceil(value);
}

// Returns the greater of a package's weight and its volumetric weight (L × W × H in cm over the divisor, in kg)
function chargedWeightOf(parcel: OrderShippingPackageDto, divisor: number): number {
  const { lengthCm, widthCm, heightCm } = parcel;
  const volumetricGrams =
    lengthCm && widthCm && heightCm ? Math.ceil(((lengthCm * widthCm * heightCm) / divisor) * 1000) : 0;
  return Math.max(parcel.weightGrams, volumetricGrams);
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

// Returns why an order of several packages cannot be booked on an account, or null when it can
function multiPackageRefusal(account: LogisticsProviderAccountDetail, isCod: boolean): string | null {
  if (!account.multiPackageEnabled) return MULTI_PACKAGE_NOT_ENABLED;
  if (isCod && !MULTI_PACKAGE_COD_PROVIDERS.includes(account.providerCode)) return MULTI_PACKAGE_PREPAID_ONLY;
  return null;
}

// Returns the booking fields only the chosen courier takes; a warehouse pickup on Shadowfax always returns to the origin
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

// True when the order has a shipment booked or on its way
function hasLiveShipment(shipments: OrderShipmentResponseDto[]): boolean {
  return shipments.some((shipment) => shipment.status !== SHIPMENT_CANCELLED);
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
    clientOrderId: shipment.clientOrderId ?? null,
    paymentMode: shipment.paymentMode,
    codAmount: shipment.codAmount,
    weightGrams: shipment.weightGrams,
    pickupAddress: shipment.pickupAddress,
    deliveryAddress: shipment.deliveryAddress,
    labelUrl: shipment.labelUrl,
    trackingUrl: shipment.trackingUrl,
    remarks: shipment.remarks,
    expectedDeliveryAt: shipment.expectedDeliveryAt,
    charge: moneyOf(shipment.chargeAmount, shipment.currency),
    chargeTax: moneyOf(shipment.chargeTaxAmount, shipment.currency),
    bookedAt: shipment.bookedAt,
    pickedUpAt: shipment.pickedUpAt ?? null,
    deliveredAt: shipment.deliveredAt ?? null,
    cancelledAt: shipment.cancelledAt,
    createdAt: shipment.createdAt,
    lastCourierUpdateAt: shipment.lastProviderUpdateAt ?? null,
    events: shipment.events.map(toEventResponse),
    // A package without a status of its own stands where its shipment does
    packages: (shipment.packages ?? []).map((parcel) => ({
      ...parcel,
      status: parcel.status ?? shipment.status,
      statusAt: parcel.statusAt ?? null,
    })),
  };
}

// Returns the part of a courier's tracking answer the order page shows
function toTrackingResponse(tracking: LogisticsTracking): OrderShipmentTrackingResponseDto {
  return {
    shipmentId: tracking.shipmentId,
    live: tracking.live,
    checkedAt: tracking.checkedAt,
    status: tracking.status,
    expectedDeliveryAt: tracking.expectedDeliveryAt,
    pickedUpAt: tracking.pickedUpAt,
    deliveredAt: tracking.deliveredAt,
    lastCourierUpdateAt: tracking.lastProviderUpdateAt ?? null,
    packages: tracking.packages.map((parcel) => ({
      packageId: parcel.packageId,
      sequence: parcel.sequence,
      awbNumber: parcel.awbNumber,
      status: parcel.status,
      events: parcel.events.map(toEventResponse),
    })),
  };
}

// Returns one courier update as the order page shows it
function toEventResponse(event: LogisticsShipmentEvent): ShipmentEventResponseDto {
  return {
    id: event.id,
    status: event.status,
    providerStatus: event.providerStatus,
    providerStatusText: event.providerStatusText,
    remarks: event.remarks,
    location: event.location,
    occurredAt: event.occurredAt,
    packageSequence: event.packageSequence ?? null,
  };
}

// Returns an amount as the string of minor units money crosses NATS in, or null when there is none
function minorUnitsOf(amount: number | null): string | null {
  return amount === null ? null : String(amount);
}

// Returns minor units from logistics as money in major units; null when there is no amount or it cannot be read
function moneyOf(minor: string | null | undefined, currency: string): CurrencyAmountDto | null {
  if (minor == null || !MINOR_UNITS.test(minor)) return null;
  return CurrencyAmountDto.from(BigInt(minor), currency);
}
