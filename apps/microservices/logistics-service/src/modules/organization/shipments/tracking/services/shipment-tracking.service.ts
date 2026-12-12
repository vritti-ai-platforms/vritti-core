import type { ProviderShipmentUpdate } from '@domain/providers/provider-transport';
import type { ShipmentPackageDto } from '@domain/shipment-packages/dto/entity/shipment-package.dto';
import { ShipmentPackagesDomainService } from '@domain/shipment-packages/services/shipment-packages.service';
import { ShipmentsDomainRepository } from '@domain/shipments/repositories/shipments.repository';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { JetStreamPublisher } from '@vritti/api-sdk/jetstream';
import { type Shipment, type ShipmentStatus, ShipmentStatusValues } from '@/db/schema';

// What applying a provider update did to a shipment
export interface AppliedShipmentUpdate {
  shipmentId: string;
  status: ShipmentStatus;
  moved: boolean;
  // Why the update was not applied at all, when it was refused rather than merely outdated
  ignoredReason: string | null;
}

// What the owner of the shipped record is told when its parcel stands somewhere new:
// org.<orgId>.logistics.shipment.status-changed
export interface ShipmentStatusChanged {
  shipmentId: string;
  reference: { type: string; id: string };
  targetId: string | null;
  siteId: string | null;
  status: ShipmentStatus;
  occurredAt: string;
}

interface AppliedUpdate {
  shipment: Shipment;
  moved: boolean;
  tellOwner: boolean;
}

export interface ApplyUpdateOptions {
  retry?: boolean;
}

interface PackageStanding {
  status: ShipmentStatus;
  statusAt: Date | null;
}

const SHIPMENT_ENTITY = 'shipment';

export const HAPPY_PATH: readonly ShipmentStatus[] = [
  ShipmentStatusValues.PICKUP_PENDING,
  ShipmentStatusValues.IN_TRANSIT,
  ShipmentStatusValues.OUT_FOR_DELIVERY,
  ShipmentStatusValues.DELIVERED,
];

const OFF_PATH: readonly ShipmentStatus[] = [
  ShipmentStatusValues.DELIVERY_FAILED,
  ShipmentStatusValues.RETURNING,
  ShipmentStatusValues.RETURNED,
  ShipmentStatusValues.LOST,
];

// Kept on a webhook event refused because its shipment was cancelled
const CANCELLED_REASON = 'The shipment this tracking number belongs to was cancelled, so its updates are not applied.';
const STATUS_CHANGED = 'status-changed';

// Applies what a provider reports about a parcel and tells the owner of the shipped record where it now stands
@Injectable()
export class ShipmentTrackingService {
  private readonly logger = new Logger(ShipmentTrackingService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly shipments: ShipmentsDomainRepository,
    private readonly packages: ShipmentPackagesDomainService,
    private readonly publisher: JetStreamPublisher,
  ) {}

  // Applies a provider update to the package it names, then works the shipment's status out from its packages
  async applyUpdate(
    accountId: string,
    update: ProviderShipmentUpdate,
    options: ApplyUpdateOptions = {},
  ): Promise<AppliedShipmentUpdate | null> {
    const found =
      (await this.shipments.findByAccountAndAwb(accountId, update.awbNumber)) ??
      (await this.shipments.findByAccountAndPackageAwb(accountId, update.awbNumber))?.shipment;
    if (!found) return null;

    // A cancelled shipment's record may already have a new booking, which a late update must never move
    if (found.status === ShipmentStatusValues.CANCELLED) {
      this.logger.warn(`Shipment ${found.id} is cancelled — ${update.providerStatus} for ${update.awbNumber} refused`);
      return { shipmentId: found.id, status: found.status, moved: false, ignoredReason: CANCELLED_REASON };
    }

    const occurredAt = update.occurredAt ?? new Date();
    const applied = await this.database.runInTransaction(async () => {
      const shipment = await this.shipments.lockById(found.id);
      // Cancelled between the read above and the lock
      if (!shipment || shipment.status === ShipmentStatusValues.CANCELLED) return null;

      const packages = await this.packages.findByShipmentId(shipment.id);
      const retry = options.retry ?? false;
      if (packages.length > 1) return this.applyToPackage(shipment, packages, update, occurredAt, retry);
      return this.applyToShipment(shipment, packages[0], update, occurredAt, retry);
    });
    if (!applied) return { shipmentId: found.id, status: found.status, moved: false, ignoredReason: null };

    // After the commit, so the owner is never told of a status that was rolled back. A failure here fails the
    // update as a whole, and its redelivery publishes again
    if (applied.tellOwner) {
      // Tells a repeat's status at the time the shipment got there
      const toldAt = applied.moved ? occurredAt : (applied.shipment.statusAt ?? occurredAt);
      await this.publishStatus(applied.shipment, toldAt);
    }
    return {
      shipmentId: applied.shipment.id,
      status: applied.shipment.status,
      moved: applied.moved,
      ignoredReason: null,
    };
  }

  // Moves a shipment of one package, or of none, straight to what the update reports
  private async applyToShipment(
    shipment: Shipment,
    only: ShipmentPackageDto | undefined,
    update: ProviderShipmentUpdate,
    occurredAt: Date,
    retry: boolean,
  ): Promise<AppliedUpdate | null> {
    // Skips a repeat without writing; a redelivery still tells the owner, in case the first telling failed
    if (update.status === shipment.status) {
      this.logger.log(`Shipment ${shipment.id} already ${shipment.status} — ${update.providerStatus} is a repeat`);
      return { shipment, moved: false, tellOwner: retry };
    }

    if (shipment.statusAt && shipment.statusAt > occurredAt) {
      this.logger.log(`Shipment ${shipment.id} kept ${shipment.status} — ${update.providerStatus} is an older update`);
      return null;
    }

    const status = update.status ?? shipment.status;
    const row = await this.shipments.update(shipment.id, {
      status,
      statusAt: occurredAt,
      providerStatus: update.providerStatus,
      ...statusTimes(shipment, status, occurredAt),
    });
    if (only) await this.packages.setStatus(only.id, status, occurredAt);
    this.logger.log(`Shipment ${shipment.id} ${shipment.status} → ${status} (${update.providerStatus})`);
    return { shipment: row, moved: true, tellOwner: Boolean(update.status) };
  }

  // Moves the packages an update is about to what it reports, then works the shipment's status out from them all
  private async applyToPackage(
    shipment: Shipment,
    packages: ShipmentPackageDto[],
    update: ProviderShipmentUpdate,
    occurredAt: Date,
    retry: boolean,
  ): Promise<AppliedUpdate | null> {
    const onShipmentNumber = update.awbNumber === shipment.awbNumber;
    // The shipment's own tracking number is its first package's
    const named = packages.find((item) => item.awbNumber === update.awbNumber) ?? packages[0];
    const reported = update.coversShipment && onShipmentNumber ? packages : [named];
    // Cancelling stays the shipment's own: the provider cancels every box under the shipment's tracking number
    const cancelled = update.status === ShipmentStatusValues.CANCELLED && onShipmentNumber;

    // Skips a repeat without writing; a redelivery still tells the owner, in case the first telling failed
    if (update.status && !cancelled && reported.every((item) => item.status === update.status)) {
      this.logger.log(`Shipment ${shipment.id} already holds ${update.status} — ${update.providerStatus} is a repeat`);
      return { shipment, moved: false, tellOwner: retry };
    }

    const fresh = reported.filter((item) => !item.statusAt || item.statusAt <= occurredAt);
    // Leaves a package already at the reported status with the time it got there
    const boxes = fresh.filter((item) => item.status !== update.status);
    // Lets a cancel through when its packages are already cancelled but the shipment is not
    if (fresh.length === 0 || (boxes.length === 0 && !cancelled)) {
      this.logger.log(`Shipment ${shipment.id} kept ${shipment.status} — ${update.providerStatus} is an older update`);
      return null;
    }

    for (const item of boxes) await this.packages.setStatus(item.id, update.status ?? item.status, occurredAt);

    const moved = new Set(boxes.map((item) => item.id));
    const standing = packages.map((item) =>
      moved.has(item.id)
        ? { status: update.status ?? item.status, statusAt: occurredAt }
        : { status: item.status, statusAt: item.statusAt },
    );
    const status = cancelled ? ShipmentStatusValues.CANCELLED : (statusFromPackages(standing) ?? shipment.status);
    const latest = !shipment.statusAt || shipment.statusAt <= occurredAt;

    const row = await this.shipments.update(shipment.id, {
      status,
      ...(latest ? { statusAt: occurredAt, providerStatus: update.providerStatus } : {}),
      ...packageTimes(shipment, update.status ?? named.status, status, standing, occurredAt),
    });
    const sequences = boxes.map((item) => item.sequence).join(', ');
    this.logger.log(
      `Shipment ${shipment.id} package ${sequences} → ${update.status ?? 'unchanged'} (${update.providerStatus}); shipment ${shipment.status} → ${status}`,
    );
    return { shipment: row, moved: true, tellOwner: Boolean(update.status) && status !== shipment.status };
  }

  // Tells the owner of the shipped record where its parcel now stands
  private async publishStatus(shipment: Shipment, occurredAt: Date): Promise<void> {
    await this.publisher.publish<ShipmentStatusChanged>({
      orgId: shipment.organizationId,
      entity: SHIPMENT_ENTITY,
      action: STATUS_CHANGED,
      occurredAt,
      data: {
        shipmentId: shipment.id,
        reference: { type: shipment.referenceType, id: shipment.referenceId },
        targetId: shipment.targetId,
        siteId: shipment.siteId,
        status: shipment.status,
        occurredAt: occurredAt.toISOString(),
      },
    });
  }
}

// The time a shipment first reached a status that has its own column; one already set is left as it is. The
// provider has the parcel from the first time it reports it in transit
function statusTimes(
  shipment: Shipment,
  status: ShipmentStatus,
  at: Date,
): Partial<Pick<Shipment, 'pickedUpAt' | 'deliveredAt' | 'cancelledAt'>> {
  if (status === ShipmentStatusValues.IN_TRANSIT && !shipment.pickedUpAt) return { pickedUpAt: at };
  if (status === ShipmentStatusValues.DELIVERED && !shipment.deliveredAt) return { deliveredAt: at };
  if (status === ShipmentStatusValues.CANCELLED && !shipment.cancelledAt) return { cancelledAt: at };
  return {};
}

// Works out where a shipment of several packages stands; null when every package was cancelled
function statusFromPackages(packages: PackageStanding[]): ShipmentStatus | null {
  const counted = packages.filter((item) => item.status !== ShipmentStatusValues.CANCELLED);
  if (counted.length === 0) return null;

  const [astray] = counted
    .filter((item) => OFF_PATH.includes(item.status))
    .sort((a, b) => (b.statusAt?.getTime() ?? 0) - (a.statusAt?.getTime() ?? 0));
  if (astray) return astray.status;

  const ranks = counted.map((item) => HAPPY_PATH.indexOf(item.status));
  const lowest = Math.min(...ranks);
  return HAPPY_PATH[lowest === 0 && ranks.some((rank) => rank > 0) ? 1 : lowest];
}

// Sets the pickup time from the first package picked up and the delivery time from the last one delivered
function packageTimes(
  shipment: Shipment,
  boxStatus: ShipmentStatus,
  status: ShipmentStatus,
  packages: PackageStanding[],
  at: Date,
): Partial<Pick<Shipment, 'pickedUpAt' | 'deliveredAt' | 'cancelledAt'>> {
  const times: Partial<Pick<Shipment, 'pickedUpAt' | 'deliveredAt' | 'cancelledAt'>> = {};
  if (HAPPY_PATH.indexOf(boxStatus) > 0 && (!shipment.pickedUpAt || shipment.pickedUpAt > at)) times.pickedUpAt = at;
  if (status === ShipmentStatusValues.DELIVERED && !shipment.deliveredAt) {
    times.deliveredAt = new Date(Math.max(...packages.map((item) => item.statusAt?.getTime() ?? at.getTime())));
  }
  if (status === ShipmentStatusValues.CANCELLED && !shipment.cancelledAt) times.cancelledAt = at;
  return times;
}
