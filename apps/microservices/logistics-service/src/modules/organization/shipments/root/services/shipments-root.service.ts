import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import {
  type DelhiveryBookingOptions,
  ProviderCodeValues,
  type ShadowfaxBookingOptions,
} from '@domain/providers/provider-transport';
import type { ShipmentPackageDto } from '@domain/shipment-packages/dto/entity/shipment-package.dto';
import { ShipmentPackagesDomainService } from '@domain/shipment-packages/services/shipment-packages.service';
import { ShipmentDto } from '@domain/shipments/dto/entity/shipment.dto';
import { ShipmentsDomainRepository } from '@domain/shipments/repositories/shipments.repository';
import { Injectable, Logger } from '@nestjs/common';
import { requireAddress } from '@vritti/api-sdk/address';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type Shipment, type ShipmentAddress, ShipmentStatusValues } from '@/db/schema';
import { ShipmentHistoryService } from '../../tracking/services/shipment-history.service';
import type { CreateProviderShipmentDto } from '../dto/request/create-provider-shipment.dto';
import type { CancelShipmentDto, ShipmentAddressDto } from '../dto/request/shipment-requests.dto';

// The provider status code our own cancel is recorded under
const CANCELLED_PROVIDER_STATUS = 'cancelled';

// Opens shipments with a provider and calls them off, with the credentials of the account the caller names; the
// organization arrives as NATS headers for RLS
@Injectable()
export class ShipmentsRootService {
  private readonly logger = new Logger(ShipmentsRootService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly registry: ProviderRegistry,
    private readonly accounts: ProviderAccountsDomainService,
    private readonly shipments: ShipmentsDomainRepository,
    private readonly packages: ShipmentPackagesDomainService,
    private readonly history: ShipmentHistoryService,
  ) {}

  // Books a parcel. Idempotent per organization and key: a repeat returns the shipment already opened. A record that
  // already has a parcel booked or on its way is refused. A refusal by the provider is thrown with its reason, and
  // no shipment is kept for it, so the same booking can be tried again
  async create(dto: CreateProviderShipmentDto): Promise<ShipmentDto> {
    const transport = this.registry.resolve(dto.providerCode);
    const account = await this.accounts.requireConnection(dto.accountId);
    if (account.providerCode !== dto.providerCode) {
      throw new BadRequestException({
        label: 'Wrong Courier Account',
        detail: `That account belongs to ${account.providerCode}, not ${dto.providerCode}. Book it with its own courier.`,
        errors: [{ field: 'accountId', message: `Not a ${dto.providerCode} account` }],
      });
    }

    const repeat = await this.shipments.findByIdempotencyKey(dto.idempotencyKey);
    if (repeat) return this.withDetails(repeat);

    if (dto.targetId) {
      const live = await this.shipments.findLiveByTarget(dto.targetId);
      if (live) {
        throw new ConflictException({
          label: 'Already Shipped',
          detail: `This order already has a ${live.providerCode} shipment (${live.awbNumber ?? 'booking'}). Cancel it first.`,
        });
      }
    }

    const packages = [...(dto.packages ?? [])].sort((a, b) => a.sequence - b.sequence);
    // Only the call that opens the shipment stores its packages, so a repeat never stores them twice
    const created = await this.database.runInTransaction(async () => {
      const row = await this.shipments.insertIfNew({
        legalEntityId: dto.legalEntityId ?? null,
        siteId: dto.siteId ?? null,
        accountId: account.id,
        providerCode: account.providerCode,
        mode: account.mode,
        referenceType: dto.referenceType,
        referenceId: dto.referenceId,
        targetId: dto.targetId ?? null,
        idempotencyKey: dto.idempotencyKey,
        clientOrderId: dto.clientOrderId ?? null,
        status: ShipmentStatusValues.PICKUP_PENDING,
        paymentMode: dto.paymentMode,
        codAmount: BigInt(dto.codAmount),
        declaredValue: BigInt(dto.declaredValue),
        currency: dto.currency,
        chargeAmount: toMinorUnits(dto.chargeAmount),
        chargeTaxAmount: toMinorUnits(dto.chargeTaxAmount),
        weightGrams: dto.weightGrams,
        lengthCm: dto.lengthCm ?? null,
        widthCm: dto.widthCm ?? null,
        heightCm: dto.heightCm ?? null,
        pickupAddress: toAddress('pickupAddress', dto.pickupAddress),
        deliveryAddress: toAddress('deliveryAddress', dto.deliveryAddress),
        returnAddress: toAddress('returnAddress', dto.returnAddress),
        items: dto.items.map((item) => ({ ...item })),
      });
      if (row) await this.packages.createForShipment(row.id, packages);
      return row;
    });
    // Another press of the same booking got there first
    if (!created) return this.withDetails(await this.requireByKey(dto.idempotencyKey));

    let booking: Awaited<ReturnType<typeof transport.bookShipment>>;
    try {
      booking = await transport.bookShipment(
        account.credentials,
        account.mode,
        {
          reference: created.clientOrderId ?? created.idempotencyKey,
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
          packages: packages.map((item) => ({
            packageId: item.packageId,
            sequence: item.sequence,
            weightGrams: item.weightGrams,
            lengthCm: item.lengthCm ?? null,
            widthCm: item.widthCm ?? null,
            heightCm: item.heightCm ?? null,
            chargedWeightGrams: item.chargedWeightGrams,
          })),
        },
        bookingOptionsOf(dto),
      );
    } catch (error) {
      // The row only held the booking's place while the provider was asked; its packages go with it
      await this.shipments.delete(created.id);
      this.logger.warn(`Shipment ${created.id} was not booked: ${error instanceof Error ? error.message : error}`);
      throw error;
    }

    const bookedAt = new Date();
    const booked = await this.database.runInTransaction(async () => {
      const row = await this.shipments.update(created.id, {
        providerStatus: booking.providerStatus,
        awbNumber: booking.awbNumber,
        providerOrderId: booking.providerOrderId,
        labelUrl: booking.labelUrl,
        trackingUrl: booking.trackingUrl,
        expectedDeliveryAt: booking.expectedDeliveryAt,
        remarks: booking.remarks,
        bookedAt,
      });
      // A parcel of one package travels under the shipment's own tracking number; several each get their own
      if (booking.packages.length > 0) await this.packages.assignPackageAwbs(row.id, booking.packages);
      else if (packages.length === 1) await this.packages.assignShipmentAwb(row.id, booking.awbNumber);
      return row;
    });
    this.logger.log(`Shipment ${booked.id} booked with ${booked.providerCode} as ${booked.awbNumber}`);
    return this.withDetails(booked);
  }

  // Cancels a parcel the provider has not picked up yet, at the provider and then here
  async cancel(dto: CancelShipmentDto): Promise<ShipmentDto> {
    const shipment = await this.shipments.findById(dto.shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found.');
    if (shipment.status === ShipmentStatusValues.CANCELLED) return this.withDetails(shipment);
    if (shipment.status !== ShipmentStatusValues.PICKUP_PENDING || !shipment.awbNumber) {
      throw new ConflictException({
        label: 'Cannot Cancel',
        detail: 'Only a shipment the courier has not picked up yet can be cancelled.',
      });
    }

    const account = await this.accounts.requireConnection(shipment.accountId);
    await this.registry
      .resolve(shipment.providerCode)
      .cancelShipment(account.credentials, shipment.mode, shipment.awbNumber);

    const cancelledAt = new Date();
    const cancelled = await this.shipments.update(shipment.id, {
      status: ShipmentStatusValues.CANCELLED,
      statusAt: cancelledAt,
      providerStatus: CANCELLED_PROVIDER_STATUS,
      cancelledAt,
    });
    this.logger.log(`Shipment ${cancelled.id} (${cancelled.awbNumber}) cancelled`);
    return this.withDetails(cancelled);
  }

  // Every shipment opened for a record, newest first, each with its packages and its history
  async listByTarget(targetId: string): Promise<ShipmentDto[]> {
    return this.toDtos(await this.shipments.findByTarget(targetId));
  }

  // One shipment with its packages and its history
  private async withDetails(shipment: Shipment): Promise<ShipmentDto> {
    const [dto] = await this.toDtos([shipment]);
    return dto;
  }

  // Builds the answers with one read each for all their packages, their history and their last provider updates
  private async toDtos(rows: Shipment[]): Promise<ShipmentDto[]> {
    const packages = await this.packages.findByShipmentIds(rows.map((row) => row.id));
    const [history, lastUpdates] = await Promise.all([
      this.history.historyOf(rows, packages),
      this.history.lastUpdatesOf(rows, packages),
    ]);
    return rows.map((row) =>
      ShipmentDto.from(
        row,
        history.get(row.id) ?? [],
        standingOf(row, packages.get(row.id) ?? []),
        lastUpdates.get(row.id) ?? null,
      ),
    );
  }

  // The shipment under an idempotency key that another call just inserted
  private async requireByKey(idempotencyKey: string): Promise<Shipment> {
    const row = await this.shipments.findByIdempotencyKey(idempotencyKey);
    if (!row) throw new NotFoundException('Shipment not found.');
    return row;
  }
}

// Gives a shipment's only package the shipment's own status
function standingOf(shipment: Shipment, packages: ShipmentPackageDto[]): ShipmentPackageDto[] {
  if (packages.length !== 1) return packages;
  return [{ ...packages[0], status: shipment.status, statusAt: shipment.statusAt ?? null }];
}

// Reads the options only the parcel's provider takes off that provider's own request
function bookingOptionsOf(dto: CreateProviderShipmentDto): ShadowfaxBookingOptions | DelhiveryBookingOptions {
  switch (dto.providerCode) {
    case ProviderCodeValues.SHADOWFAX:
      return { pickupType: dto.pickupType, returnType: dto.returnType };
    case ProviderCodeValues.DELHIVERY:
      return { pickupDate: dto.pickupDate, pickupTime: dto.pickupTime, pickupEmail: dto.pickupEmail ?? null };
  }
}

// Converts a minor-units string to the stored bigint; null when the caller sent none
function toMinorUnits(amount: string | null | undefined): bigint | null {
  return amount === null || amount === undefined ? null : BigInt(amount);
}

// The address as it is kept on the shipment: checked against its country, refused without the parts a courier needs
function toAddress(field: string, { name, phone, address }: ShipmentAddressDto): ShipmentAddress {
  const checked = requireAddress(address, `${field}.address`);
  const { city, region, postalCode } = checked;
  if (!city || !region || !postalCode) {
    const missing = Object.entries({ city, region, postalCode }).filter(([, value]) => !value);
    throw new BadRequestException({
      label: 'Address Incomplete For Courier',
      detail: 'A courier needs the city, region and postal code of every address on a shipment.',
      errors: missing.map(([part]) => ({ field: `${field}.address.${part}`, message: 'Required by the courier' })),
    });
  }
  return { name, phone, address: { ...checked, city, region, postalCode } };
}
