import type { CreateProviderOrderShipmentDto } from '@commerce/orders/dto/request/create-provider-order-shipment.dto';
import type {
  OrderShipmentLabelsResponseDto,
  OrderShipmentTrackingResponseDto,
} from '@commerce/orders/dto/response/order-shipment-tracking-response.dto';
import type {
  OrderShipmentResponseDto,
  OrderShippingEstimatesResponseDto,
  OrderShippingResponseDto,
} from '@commerce/orders/dto/response/order-shipping-response.dto';
import type { SiteDto } from '@domain/site/dto/entity/site.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { type Address, type AddressPart, AddressPartValues, addressFormat } from '@vritti/api-sdk/address';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { degrees, PDFDocument } from 'pdf-lib';
import { postalCodeOf } from '@/modules/logistics-gateway/postal-code';

const LABEL_FETCH_TIMEOUT_MS = 15_000;
const LABEL_MAX_BYTES = 10 * 1024 * 1024;
// 3.94 × 5.91 in, the thermal label every package label prints on, in PDF points
const LABEL_PAGE_SIZE: [number, number] = [3.94 * 72, 5.91 * 72];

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

interface OrderPickup {
  siteId: string;
  legalEntityId: string | null;
  address: CourierStop | null;
  missing: string[];
  postalCode: string | null;
}

@Injectable()
export class OrderShipmentsGatewayService {
  private readonly logger = new Logger(OrderShipmentsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Books the order's sealed packages with one of the site's couriers, as one shipment collected from the site
  async createShipment(
    orderId: string,
    siteId: string,
    dto: CreateProviderOrderShipmentDto,
  ): Promise<OrderShipmentResponseDto> {
    const pickup = await this.pickupFor(siteId);
    this.logger.log(`site.orders.shipments.create — order ${orderId} via ${dto.provider}`);
    return this.nats.send('commerce', 'site.orders.shipments.create', { ...dto, orderId, pickup });
  }

  // Cancels the order's parcel at its courier, while the courier has not picked it up
  async cancelShipment(orderId: string, shipmentId: string): Promise<OrderShipmentResponseDto> {
    this.logger.log(`site.orders.shipments.cancel — order ${orderId} shipment ${shipmentId}`);
    return this.nats.send('commerce', 'site.orders.shipments.cancel', { orderId, shipmentId });
  }

  // Prices the order's sealed packages with each of the site's couriers, collected from the site
  async getShippingEstimates(orderId: string, siteId: string): Promise<OrderShippingEstimatesResponseDto> {
    const pickup = await this.pickupFor(siteId);
    this.logger.log(`site.orders.shipping.estimates — order ${orderId}`);
    return this.nats.send('commerce', 'site.orders.shipping.estimates', { orderId, pickup });
  }

  // Returns what the order page needs to book a courier: the site's couriers, its pickup address and the shipments
  async getShipping(orderId: string, siteId: string): Promise<OrderShippingResponseDto> {
    const pickup = await this.pickupFor(siteId);
    this.logger.log(`site.orders.shipping.find — order ${orderId}`);
    return this.nats.send('commerce', 'site.orders.shipping.find', { orderId, pickup });
  }

  // Asks the courier where each package of the order's shipment stands
  async getShipmentTracking(orderId: string, shipmentId: string): Promise<OrderShipmentTrackingResponseDto> {
    this.logger.log(`site.orders.shipments.track — order ${orderId} shipment ${shipmentId}`);
    return this.nats.send('commerce', 'site.orders.shipments.track', { orderId, shipmentId });
  }

  // Returns the link to the printable label of each package of the order's shipment, from its courier
  async getShipmentLabels(orderId: string, shipmentId: string): Promise<OrderShipmentLabelsResponseDto> {
    this.logger.log(`site.orders.shipments.labels — order ${orderId} shipment ${shipmentId}`);
    return this.nats.send('commerce', 'site.orders.shipments.labels', { orderId, shipmentId });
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

  // Reads the order's site as the pickup commerce books from
  private async pickupFor(siteId: string): Promise<OrderPickup> {
    return pickupOf(await this.siteService.findById(siteId));
  }
}

// The site as a pickup address, or the parts of its address still missing, named as its country names them
function pickupOf(site: SiteDto): OrderPickup {
  const level = {
    siteId: site.id,
    legalEntityId: site.legalEntityId,
    postalCode: postalCodeOf(site.address?.postalCode),
  };
  const phone = site.metadata?.phone?.trim();
  const phoneMissing = phone ? [] : ['phone'];
  if (!site.address) return { ...level, address: null, missing: ['address', ...phoneMissing] };
  const { names } = addressFormat(site.address.countryCode);
  const courier = courierAddressOf(site.address);
  if ('missing' in courier) {
    return { ...level, address: null, missing: [...courier.missing.map((part) => names[part].noun), ...phoneMissing] };
  }
  if (!phone) return { ...level, address: null, missing: phoneMissing };
  return { ...level, address: { name: site.name, phone, address: courier.address }, missing: [] };
}

// The address as a courier takes it, or the parts a courier needs that it lacks
function courierAddressOf(address: Address): { address: CourierAddress } | { missing: AddressPart[] } {
  const { city, region, postalCode } = address;
  if (city && region && postalCode) return { address: { ...address, city, region, postalCode } };
  return { missing: COURIER_PARTS.filter((part) => !address[part]) };
}
