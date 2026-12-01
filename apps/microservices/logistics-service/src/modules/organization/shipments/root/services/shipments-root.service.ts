import { ProviderRegistry } from '@domain/providers/provider-registry';
import { ShipmentDto, type ShipmentEventDto } from '@domain/shipments/dto/entity/shipment.dto';
import { ShipmentsDomainRepository } from '@domain/shipments/repositories/shipments.repository';
import { WebhookEventsDomainRepository } from '@domain/webhook-events/repositories/webhook-events.repository';
import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type Shipment, type ShipmentAddress, ShipmentStatusValues, type WebhookEvent } from '@/db/schema';
import type { CancelShipmentDto, CreateShipmentDto, ShipmentAddressDto } from '../dto/request/shipment-requests.dto';

// The provider status code our own cancel is recorded under
const CANCELLED_PROVIDER_STATUS = 'cancelled';

// Opens shipments with a provider and calls them off. Core resolves the account and decrypts its credentials per
// call; the organization arrives as NATS headers for RLS
@Injectable()
export class ShipmentsRootService {
  private readonly logger = new Logger(ShipmentsRootService.name);

  constructor(
    private readonly registry: ProviderRegistry,
    private readonly shipments: ShipmentsDomainRepository,
    private readonly webhookEvents: WebhookEventsDomainRepository,
  ) {}

  // Books a parcel. Idempotent per organization and key: a repeat returns the shipment already opened. A record that
  // already has a parcel booked or on its way is refused. A refusal by the provider is thrown with its reason, and
  // no shipment is kept for it, so the same booking can be tried again
  async create(dto: CreateShipmentDto): Promise<ShipmentDto> {
    const transport = this.registry.resolve(dto.providerCode);

    const repeat = await this.shipments.findByIdempotencyKey(dto.idempotencyKey);
    if (repeat) return this.withEvents(repeat);

    if (dto.targetId) {
      const live = await this.shipments.findLiveByTarget(dto.targetId);
      if (live) {
        throw new ConflictException({
          label: 'Already Shipped',
          detail: `This order already has a ${live.providerCode} shipment (${live.awbNumber ?? 'booking'}). Cancel it first.`,
        });
      }
    }

    const created = await this.shipments.insertIfNew({
      legalEntityId: dto.legalEntityId ?? null,
      siteId: dto.siteId ?? null,
      accountId: dto.accountId,
      providerCode: dto.providerCode,
      mode: dto.mode,
      referenceType: dto.referenceType,
      referenceId: dto.referenceId,
      targetId: dto.targetId ?? null,
      idempotencyKey: dto.idempotencyKey,
      status: ShipmentStatusValues.PICKUP_PENDING,
      paymentMode: dto.paymentMode,
      codAmount: BigInt(dto.codAmount),
      declaredValue: BigInt(dto.declaredValue),
      currency: dto.currency,
      weightGrams: dto.weightGrams,
      lengthCm: dto.lengthCm ?? null,
      widthCm: dto.widthCm ?? null,
      heightCm: dto.heightCm ?? null,
      pickupAddress: toAddress(dto.pickupAddress),
      deliveryAddress: toAddress(dto.deliveryAddress),
      returnAddress: toAddress(dto.returnAddress),
      items: dto.items.map((item) => ({ ...item })),
    });
    // Another press of the same booking got there first
    if (!created) return this.withEvents(await this.requireByKey(dto.idempotencyKey));

    let booking: Awaited<ReturnType<typeof transport.bookShipment>>;
    try {
      booking = await transport.bookShipment(dto.credentials, dto.mode, {
        reference: created.idempotencyKey,
        invoiceNumber: dto.invoiceNumber,
        paymentMode: created.paymentMode,
        codAmount: created.codAmount,
        declaredValue: created.declaredValue,
        currency: created.currency,
        weightGrams: created.weightGrams,
        lengthCm: created.lengthCm,
        widthCm: created.widthCm,
        heightCm: created.heightCm,
        pickupAddress: created.pickupAddress,
        deliveryAddress: created.deliveryAddress,
        returnAddress: created.returnAddress,
        items: created.items,
        siteId: created.siteId,
        pickupDate: dto.pickupDate ?? null,
        pickupTime: dto.pickupTime ?? null,
        pickupEmail: dto.pickupEmail ?? null,
      });
    } catch (error) {
      // The row only held the booking's place while the provider was asked
      await this.shipments.delete(created.id);
      this.logger.warn(`Shipment ${created.id} was not booked: ${error instanceof Error ? error.message : error}`);
      throw error;
    }

    const bookedAt = new Date();
    const booked = await this.shipments.update(created.id, {
      providerStatus: booking.providerStatus,
      awbNumber: booking.awbNumber,
      providerOrderId: booking.providerOrderId,
      labelUrl: booking.labelUrl,
      trackingUrl: booking.trackingUrl,
      expectedDeliveryAt: booking.expectedDeliveryAt,
      remarks: booking.remarks,
      bookedAt,
    });
    this.logger.log(`Shipment ${booked.id} booked with ${booked.providerCode} as ${booked.awbNumber}`);
    return this.withEvents(booked);
  }

  // Cancels a parcel the provider has not picked up yet, at the provider and then here
  async cancel(dto: CancelShipmentDto): Promise<ShipmentDto> {
    const shipment = await this.shipments.findById(dto.shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found.');
    if (shipment.status === ShipmentStatusValues.CANCELLED) return this.withEvents(shipment);
    if (shipment.status !== ShipmentStatusValues.PICKUP_PENDING || !shipment.awbNumber) {
      throw new ConflictException({
        label: 'Cannot Cancel',
        detail: 'Only a shipment the courier has not picked up yet can be cancelled.',
      });
    }

    await this.registry
      .resolve(shipment.providerCode)
      .cancelShipment(dto.credentials, shipment.mode, shipment.awbNumber);

    const cancelledAt = new Date();
    const cancelled = await this.shipments.update(shipment.id, {
      status: ShipmentStatusValues.CANCELLED,
      statusAt: cancelledAt,
      providerStatus: CANCELLED_PROVIDER_STATUS,
      cancelledAt,
    });
    this.logger.log(`Shipment ${cancelled.id} (${cancelled.awbNumber}) cancelled`);
    return this.withEvents(cancelled);
  }

  // Every shipment opened for a record, newest first, each with its history
  async listByTarget(targetId: string): Promise<ShipmentDto[]> {
    const rows = await this.shipments.findByTarget(targetId);
    const history = await this.historyOf(rows);
    return rows.map((row) => ShipmentDto.from(row, history.get(row.id) ?? []));
  }

  // One shipment with its history
  private async withEvents(shipment: Shipment): Promise<ShipmentDto> {
    const history = await this.historyOf([shipment]);
    return ShipmentDto.from(shipment, history.get(shipment.id) ?? []);
  }

  // What the provider reported about each shipment, oldest first. Read from the webhook updates that moved the
  // parcel: each is kept as received, and the provider's own format says what it means
  private async historyOf(rows: Shipment[]): Promise<Map<string, ShipmentEventDto[]>> {
    const history = new Map<string, ShipmentEventDto[]>();
    const awbNumbers = rows.flatMap((row) => (row.awbNumber ? [row.awbNumber] : []));
    const events = await this.webhookEvents.findProcessedByAwbNumbers(awbNumbers);

    for (const row of rows) {
      const own = events.filter((event) => event.accountId === row.accountId && event.awbNumber === row.awbNumber);
      const read = own.flatMap((event) => this.readEvent(row.providerCode, event));
      history.set(
        row.id,
        read.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime()),
      );
    }
    return history;
  }

  // One stored update as the history shows it; none when it says nothing about where the parcel stands
  private readEvent(providerCode: string, event: WebhookEvent): ShipmentEventDto[] {
    const [update] = this.registry.resolve(providerCode).parseWebhook(JSON.stringify(event.payload), {});
    if (!update?.status) return [];
    return [
      {
        id: event.id,
        status: update.status,
        providerStatus: update.providerStatus,
        providerStatusText: update.providerStatusText,
        remarks: update.remarks,
        location: update.location,
        occurredAt: update.occurredAt ?? event.receivedAt,
      },
    ];
  }

  // The shipment under an idempotency key that another call just inserted
  private async requireByKey(idempotencyKey: string): Promise<Shipment> {
    const row = await this.shipments.findByIdempotencyKey(idempotencyKey);
    if (!row) throw new NotFoundException('Shipment not found.');
    return row;
  }
}

// The address as it is kept on the shipment
function toAddress(address: ShipmentAddressDto): ShipmentAddress {
  return {
    name: address.name,
    phone: address.phone,
    line1: address.line1,
    ...(address.line2 ? { line2: address.line2 } : {}),
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: address.country,
  };
}
