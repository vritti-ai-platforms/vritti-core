import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import type { ProviderShipmentUpdate, ProviderTracking } from '@domain/providers/provider-transport';
import type { ShipmentPackageDto } from '@domain/shipment-packages/dto/entity/shipment-package.dto';
import { ShipmentPackagesDomainService } from '@domain/shipment-packages/services/shipment-packages.service';
import type { ShipmentEventDto } from '@domain/shipments/dto/entity/shipment.dto';
import type {
  ShipmentTrackingDto,
  ShipmentTrackingPackageDto,
} from '@domain/shipments/dto/entity/shipment-tracking.dto';
import type { TrackShipmentDto } from '@domain/shipments/dto/request/track-shipment.dto';
import { ShipmentsDomainRepository } from '@domain/shipments/repositories/shipments.repository';
import { Injectable, Logger } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { type Shipment, type ShipmentStatus, ShipmentStatusValues } from '@/db/schema';
import { packageSequenceOf, ShipmentHistoryService, trackingNumbersOf } from './shipment-history.service';
import { HAPPY_PATH, ShipmentTrackingService } from './shipment-tracking.service';

interface Standing {
  status: ShipmentStatus;
  statusAt: Date | null;
}

const COLLECTED: readonly ShipmentStatus[] = [
  ShipmentStatusValues.IN_TRANSIT,
  ShipmentStatusValues.OUT_FOR_DELIVERY,
  ShipmentStatusValues.DELIVERED,
];

@Injectable()
export class ShipmentTrackService {
  private readonly logger = new Logger(ShipmentTrackService.name);

  constructor(
    private readonly registry: ProviderRegistry,
    private readonly accounts: ProviderAccountsDomainService,
    private readonly shipments: ShipmentsDomainRepository,
    private readonly packages: ShipmentPackagesDomainService,
    private readonly tracking: ShipmentTrackingService,
    private readonly history: ShipmentHistoryService,
  ) {}

  // Reads every package's history from the provider and applies where each stands
  async track(dto: TrackShipmentDto): Promise<ShipmentTrackingDto> {
    const shipment = await this.shipments.findById(dto.shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found.');
    const packages = await this.packages.findByShipmentId(shipment.id);
    const checkedAt = new Date();

    const awbNumbers = trackingNumbersOf(shipment, packages);
    if (shipment.status === ShipmentStatusValues.CANCELLED || awbNumbers.length === 0) {
      return this.answer(shipment, packages, null, checkedAt);
    }

    const account = await this.accounts.requireConnection(shipment.accountId);
    let tracked: ProviderTracking[];
    try {
      tracked = await this.registry
        .resolve(shipment.providerCode)
        .trackShipment(account.credentials, shipment.mode, awbNumbers);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Shipment ${shipment.id} could not be tracked at ${shipment.providerCode}: ${reason}`);
      return this.answer(shipment, packages, null, checkedAt);
    }

    await this.applyLatest(shipment, packages, tracked);
    await this.saveTimes(shipment, tracked);

    const current = (await this.shipments.findById(shipment.id)) ?? shipment;
    return this.answer(current, await this.packages.findByShipmentId(shipment.id), tracked, checkedAt);
  }

  // Runs each parcel's latest standing through the path a webhook update takes, only where it is ahead of the held one
  private async applyLatest(
    shipment: Shipment,
    packages: ShipmentPackageDto[],
    tracked: ProviderTracking[],
  ): Promise<void> {
    for (const parcel of tracked) {
      const latest = latestStanding(parcel.updates);
      if (!latest) continue;
      const ahead = standingAhead(storedStanding(shipment, packages, parcel.awbNumber), latest);
      if (!ahead) continue;
      try {
        await this.tracking.applyUpdate(shipment.accountId, {
          ...latest,
          awbNumber: parcel.awbNumber,
          occurredAt: ahead.occurredAt,
        });
      } catch (error) {
        // The page still shows what the provider said; the same update is applied on the next read or by its webhook
        const reason = error instanceof Error ? error.message : 'unknown error';
        this.logger.warn(`Shipment ${shipment.id} was not moved by ${latest.providerStatus}: ${reason}`);
      }
    }
  }

  // Keeps the delivery date the provider now expects, and the first pickup its history shows when none is held
  private async saveTimes(shipment: Shipment, tracked: ProviderTracking[]): Promise<void> {
    const expected = tracked
      .flatMap((parcel) => (parcel.expectedDeliveryAt ? [parcel.expectedDeliveryAt.getTime()] : []))
      .sort((a, b) => b - a)[0];
    const collected = tracked
      .flatMap((parcel) => parcel.updates)
      .flatMap((update) =>
        update.status && COLLECTED.includes(update.status) && update.occurredAt ? [update.occurredAt.getTime()] : [],
      )
      .sort((a, b) => a - b)[0];

    const current = await this.shipments.findById(shipment.id);
    if (!current || current.status === ShipmentStatusValues.CANCELLED) return;
    const changes: Partial<Pick<Shipment, 'expectedDeliveryAt' | 'pickedUpAt'>> = {};
    if (expected !== undefined && current.expectedDeliveryAt?.getTime() !== expected) {
      changes.expectedDeliveryAt = new Date(expected);
    }
    if (collected !== undefined && (!current.pickedUpAt || current.pickedUpAt.getTime() > collected)) {
      changes.pickedUpAt = new Date(collected);
    }
    if (Object.keys(changes).length === 0) return;

    try {
      await this.shipments.update(shipment.id, changes);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Shipment ${shipment.id} could not keep the provider's times: ${reason}`);
    }
  }

  // Builds the answer from the provider's history alone; a package the provider listed nothing for has none
  private async answer(
    shipment: Shipment,
    packages: ShipmentPackageDto[],
    tracked: ProviderTracking[] | null,
    checkedAt: Date,
  ): Promise<ShipmentTrackingDto> {
    const lastUpdates = await this.history.lastUpdatesOf([shipment], new Map([[shipment.id, packages]]));
    const eventsOf = (awbNumber: string | null, sequence: number | null): ShipmentEventDto[] => {
      const parcel = tracked?.find((entry) => entry.awbNumber === awbNumber);
      return parcel ? toEvents(parcel, sequence, checkedAt) : [];
    };

    // A shipment of one package, or of none, stands where its only parcel does
    const boxes: ShipmentTrackingPackageDto[] =
      packages.length > 1
        ? packages.map((item) => ({
            packageId: item.packageId,
            sequence: item.sequence,
            awbNumber: item.awbNumber,
            status: item.status,
            events: eventsOf(item.awbNumber, item.sequence),
          }))
        : [
            {
              packageId: packages[0]?.packageId ?? null,
              sequence: packages[0]?.sequence ?? 1,
              awbNumber: packages[0]?.awbNumber ?? shipment.awbNumber ?? null,
              status: shipment.status,
              events: eventsOf(packages[0]?.awbNumber ?? shipment.awbNumber ?? null, packages[0]?.sequence ?? null),
            },
          ];

    return {
      shipmentId: shipment.id,
      live: tracked !== null,
      checkedAt,
      status: shipment.status,
      expectedDeliveryAt: shipment.expectedDeliveryAt ?? null,
      pickedUpAt: shipment.pickedUpAt ?? null,
      deliveredAt: shipment.deliveredAt ?? null,
      lastProviderUpdateAt: lastUpdates.get(shipment.id) ?? null,
      packages: boxes,
    };
  }
}

// Picks the newest update that says where the parcel stands
function latestStanding(updates: ProviderShipmentUpdate[]): ProviderShipmentUpdate | undefined {
  let latest: ProviderShipmentUpdate | undefined;
  for (const update of updates) {
    if (!update.status) continue;
    if (!latest?.occurredAt || !update.occurredAt || update.occurredAt >= latest.occurredAt) latest = update;
  }
  return latest;
}

// Reads where we hold the parcel under a tracking number: its package, or the shipment
function storedStanding(shipment: Shipment, packages: ShipmentPackageDto[], awbNumber: string): Standing {
  if (packages.length > 1) {
    const sequence = packageSequenceOf(shipment, packages, awbNumber);
    const box = packages.find((item) => item.sequence === sequence);
    if (box) return { status: box.status, statusAt: box.statusAt };
  }
  return { status: shipment.status, statusAt: shipment.statusAt ?? null };
}

// Decides whether the provider's standing is ahead of the held one, answering the time to apply it at; null when not
function standingAhead(stored: Standing, update: ProviderShipmentUpdate): { occurredAt: Date | null } | null {
  if (!update.status) return null;
  const held = HAPPY_PATH.indexOf(stored.status);
  const reported = HAPPY_PATH.indexOf(update.status);

  // Compares happy-path statuses by rank alone, so a step forward is kept even when its time is missing or older
  if (held >= 0 && reported >= 0) {
    if (reported <= held) return null;
    const older = stored.statusAt && (!update.occurredAt || update.occurredAt < stored.statusAt);
    return { occurredAt: older ? stored.statusAt : update.occurredAt };
  }

  if (update.status === stored.status || !update.occurredAt) return null;
  if (stored.statusAt && update.occurredAt <= stored.statusAt) return null;
  return { occurredAt: update.occurredAt };
}

// Maps a parcel's scans to history events, oldest first
function toEvents(parcel: ProviderTracking, packageSequence: number | null, checkedAt: Date): ShipmentEventDto[] {
  return parcel.updates
    .flatMap((update) =>
      update.status
        ? [
            {
              id: update.dedupeKey,
              status: update.status,
              providerStatus: update.providerStatus,
              providerStatusText: update.providerStatusText,
              remarks: update.remarks,
              location: update.location,
              occurredAt: update.occurredAt ?? checkedAt,
              packageSequence,
            },
          ]
        : [],
    )
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}
