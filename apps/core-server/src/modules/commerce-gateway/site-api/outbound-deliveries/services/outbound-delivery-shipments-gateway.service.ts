import type { CreateProviderShipmentDto } from '@commerce/outbound-deliveries/dto/request/create-provider-shipment.dto';
import {
  type OutboundDeliveriesLabelsResponseDto,
  OutboundDeliveryLabelsStatusValues,
} from '@commerce/outbound-deliveries/dto/response/outbound-deliveries-labels-response.dto';
import type {
  OutboundDeliveryShipmentLabelResponseDto,
  OutboundDeliveryShipmentLabelsResponseDto,
  OutboundDeliveryShipmentTrackingResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-shipment-tracking-response.dto';
import type {
  OutboundDeliveryShipmentResponseDto,
  OutboundDeliveryShippingEstimatesResponseDto,
  OutboundDeliveryShippingResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-shipping-response.dto';
import type { SiteDto } from '@domain/site/dto/entity/site.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { type Address, type AddressPart, AddressPartValues, addressFormat } from '@vritti/api-sdk/address';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { PDFDocument } from 'pdf-lib';
import { postalCodeOf } from '@/modules/logistics-gateway/postal-code';

const LABEL_FETCH_TIMEOUT_MS = 15_000;
const LABEL_MAX_BYTES = 10 * 1024 * 1024;
// How much a label that runs onto a second page is shrunk, so the part on that page fits beneath it on one page
const LABEL_SPILL_SCALE = 0.95;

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

interface OutboundDeliveryPickup {
  siteId: string;
  legalEntityId: string | null;
  address: CourierStop | null;
  missing: string[];
  postalCode: string | null;
}

@Injectable()
export class OutboundDeliveryShipmentsGatewayService {
  private readonly logger = new Logger(OutboundDeliveryShipmentsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Books the delivery's sealed packages with one of the site's couriers, as one shipment collected from the site
  async createShipment(
    deliveryId: string,
    siteId: string,
    dto: CreateProviderShipmentDto,
  ): Promise<OutboundDeliveryShipmentResponseDto> {
    const pickup = await this.pickupFor(siteId);
    this.logger.log(`site.outboundDeliveries.shipments.create — delivery ${deliveryId} via ${dto.provider}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.shipments.create', { ...dto, deliveryId, pickup });
  }

  // Cancels the delivery's parcel at its courier, while the courier has not picked it up
  async cancelShipment(deliveryId: string, shipmentId: string): Promise<OutboundDeliveryShipmentResponseDto> {
    this.logger.log(`site.outboundDeliveries.shipments.cancel — delivery ${deliveryId} shipment ${shipmentId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.shipments.cancel', { deliveryId, shipmentId });
  }

  // Prices the delivery's sealed packages with each of the site's couriers, collected from the site
  async getShippingEstimates(
    deliveryId: string,
    siteId: string,
  ): Promise<OutboundDeliveryShippingEstimatesResponseDto> {
    const pickup = await this.pickupFor(siteId);
    this.logger.log(`site.outboundDeliveries.shipping.estimates — delivery ${deliveryId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.shipping.estimates', { deliveryId, pickup });
  }

  // Returns what the delivery page needs to book a courier: the site's couriers, its pickup address and the shipments
  async getShipping(deliveryId: string, siteId: string): Promise<OutboundDeliveryShippingResponseDto> {
    const pickup = await this.pickupFor(siteId);
    this.logger.log(`site.outboundDeliveries.shipping.find — delivery ${deliveryId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.shipping.find', { deliveryId, pickup });
  }

  // Asks the courier where each package of the delivery's shipment stands
  async getShipmentTracking(
    deliveryId: string,
    shipmentId: string,
  ): Promise<OutboundDeliveryShipmentTrackingResponseDto> {
    this.logger.log(`site.outboundDeliveries.shipments.track — delivery ${deliveryId} shipment ${shipmentId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.shipments.track', { deliveryId, shipmentId });
  }

  // Returns the link to the printable label of each package of the delivery's shipment, from its courier
  async getShipmentLabels(deliveryId: string, shipmentId: string): Promise<OutboundDeliveryShipmentLabelsResponseDto> {
    this.logger.log(`site.outboundDeliveries.shipments.labels — delivery ${deliveryId} shipment ${shipmentId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.shipments.labels', { deliveryId, shipmentId });
  }

  // Reads one package's label file from the courier's link, so the browser gets it from us as one page
  async getShipmentLabelFile(
    deliveryId: string,
    shipmentId: string,
    sequence: number,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const { labels } = await this.getShipmentLabels(deliveryId, shipmentId);
    const label = labels.length === 1 ? labels[0] : labels.find((candidate) => candidate.sequence === sequence);
    const buffer = label ? await this.readLabelFile(shipmentId, label) : null;
    if (!label || !buffer) {
      throw new BadRequestException({
        label: 'Labels Unavailable',
        detail: `The courier gave no label for package ${sequence}. Try again in a few minutes.`,
      });
    }
    return { buffer: await this.toLabelPage(buffer, shipmentId), filename: `label-${label.awbNumber}.pdf` };
  }

  // Puts the label of every package of each delivery's booked shipment into one PDF, one page per label, in the order the
  // deliveries were given. Refused whole, naming the deliveries, when any has no booked courier or a label its courier
  // would not give
  async getDeliveryLabelsFile(deliveryIds: string[]): Promise<{ buffer: Buffer; filename: string }> {
    this.logger.log(`site.outboundDeliveries.shipments.labelsForDeliveries — ${deliveryIds.length} deliveries`);
    const { deliveries } = await this.nats.send<OutboundDeliveriesLabelsResponseDto>(
      'commerce',
      'site.outboundDeliveries.shipments.labelsForDeliveries',
      { deliveryIds },
    );
    const unbooked: string[] = [];
    const unreadable: string[] = [];
    const throttled: string[] = [];
    const merged = await PDFDocument.create();
    for (const delivery of deliveries) {
      switch (delivery.status) {
        case OutboundDeliveryLabelsStatusValues.UNBOOKED:
          unbooked.push(delivery.deliveryNumber);
          break;
        case OutboundDeliveryLabelsStatusValues.UNREADABLE:
          unreadable.push(delivery.deliveryNumber);
          break;
        case OutboundDeliveryLabelsStatusValues.THROTTLED:
          throttled.push(delivery.deliveryNumber);
          break;
        case OutboundDeliveryLabelsStatusValues.READY:
          if (!(await this.addDeliveryLabels(merged, delivery.shipmentId, delivery.labels)))
            unreadable.push(delivery.deliveryNumber);
          break;
      }
    }

    if (unbooked.length > 0 || unreadable.length > 0 || throttled.length > 0) {
      throw new BadRequestException({
        label: 'Labels Unavailable',
        detail: [
          unbooked.length > 0 ? `No courier is booked for ${unbooked.join(', ')}.` : null,
          unreadable.length > 0
            ? `The courier gave no label for ${unreadable.join(', ')}; try again in a few minutes.`
            : null,
          throttled.length > 0
            ? `The courier is limiting how fast labels can be read, so ${throttled.join(', ')} could not be read; print them again in a minute.`
            : null,
          'Leave those deliveries out to print the rest.',
        ]
          .filter((sentence): sentence is string => sentence !== null)
          .join(' '),
      });
    }
    return { buffer: Buffer.from(await merged.save()), filename: `labels-${deliveries.length}-deliveries.pdf` };
  }

  // Reads each package's label file of one shipment, by package, and adds each to the document as one page; false,
  // leaving the document without them, when any file could not be read or is not a readable PDF
  private async addDeliveryLabels(
    target: PDFDocument,
    shipmentId: string,
    labels: OutboundDeliveryShipmentLabelResponseDto[],
  ): Promise<boolean> {
    const files: Buffer[] = [];
    for (const label of [...labels].sort((a, b) => a.sequence - b.sequence)) {
      const file = await this.readLabelFile(shipmentId, label);
      if (!file) return false;
      files.push(file);
    }
    try {
      const sources = await Promise.all(files.map((file) => PDFDocument.load(file)));
      const pages = await PDFDocument.create();
      for (const source of sources) await addLabelPage(pages, source);
      for (const page of await target.copyPages(pages, pages.getPageIndices())) target.addPage(page);
      return true;
    } catch (error: unknown) {
      this.logger.warn(
        `Label file of shipment ${shipmentId} could not be added to the labels file: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  // Reads one label file from the courier's link; null when the link is not one we read from, or the file cannot be had
  private async readLabelFile(
    shipmentId: string,
    label: OutboundDeliveryShipmentLabelResponseDto,
  ): Promise<Buffer | null> {
    if (!label.url.startsWith('https://')) return null;
    const response = await fetch(label.url, { signal: AbortSignal.timeout(LABEL_FETCH_TIMEOUT_MS) }).catch(() => null);
    if (!response?.ok) {
      this.logger.warn(
        `Label file of shipment ${shipmentId} package ${label.sequence} could not be read from the courier`,
      );
      return null;
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer.length === 0 || buffer.length > LABEL_MAX_BYTES ? null : buffer;
  }

  // Returns the courier's label file as one page; a file that is not a readable PDF is passed on as the courier sent it
  private async toLabelPage(buffer: Buffer, shipmentId: string): Promise<Buffer> {
    try {
      const document = await PDFDocument.create();
      await addLabelPage(document, await PDFDocument.load(buffer));
      return Buffer.from(await document.save());
    } catch (error: unknown) {
      this.logger.warn(
        `Label file of shipment ${shipmentId} could not be put on one page: ${error instanceof Error ? error.message : String(error)}`,
      );
      return buffer;
    }
  }

  // Reads the delivery's site as the pickup commerce books from
  private async pickupFor(siteId: string): Promise<OutboundDeliveryPickup> {
    return pickupOf(await this.siteService.findById(siteId));
  }
}

// The site as a pickup address, or the parts of its address still missing, named as its country names them
function pickupOf(site: SiteDto): OutboundDeliveryPickup {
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

// Adds a courier's label file to the document as one page the size of its first page, margins and all. A label that
// ran onto a second page is shrunk by LABEL_SPILL_SCALE and centred, and the top of that page, as much as the shrinking
// makes room for, drawn beneath it; any later page is left out
async function addLabelPage(target: PDFDocument, source: PDFDocument): Promise<void> {
  const [first, second] = source.getPages();
  if (!second) {
    const [page] = await target.copyPages(source, [0]);
    target.addPage(page);
    return;
  }

  const { width, height } = first.getSize();
  const spill = height / LABEL_SPILL_SCALE - height;
  const next = second.getMediaBox();
  const [head] = await target.embedPages([first]);
  const [tail] = await target.embedPages(
    [second],
    [{ left: next.x, bottom: next.y + next.height - spill, right: next.x + next.width, top: next.y + next.height }],
  );
  const page = target.addPage([width, height]);
  const x = (width - width * LABEL_SPILL_SCALE) / 2;
  page.drawPage(head, { x, y: spill * LABEL_SPILL_SCALE, xScale: LABEL_SPILL_SCALE, yScale: LABEL_SPILL_SCALE });
  page.drawPage(tail, { x, y: 0, xScale: LABEL_SPILL_SCALE, yScale: LABEL_SPILL_SCALE });
}
