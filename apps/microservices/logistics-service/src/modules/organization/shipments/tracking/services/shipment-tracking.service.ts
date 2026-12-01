import type { ProviderShipmentUpdate } from '@domain/providers/provider-transport';
import { ShipmentsDomainRepository } from '@domain/shipments/repositories/shipments.repository';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { JetStreamPublisher } from '@vritti/api-sdk/jetstream';
import { type Shipment, type ShipmentStatus, ShipmentStatusValues } from '@/db/schema';

// What applying a provider update did to a shipment
export interface AppliedShipmentUpdate {
  shipmentId: string;
  status: ShipmentStatus;
  // True when the shipment was set from this update; false when the update is older than what the shipment holds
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

const SHIPMENT_ENTITY = 'shipment';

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
    private readonly publisher: JetStreamPublisher,
  ) {}

  // Moves the shipment the account booked under that tracking number to the status the update reports. Null when
  // the account holds no such shipment. An update older than the one the shipment already stands on changes
  // nothing: the parcel has since moved on. A provider status that says nothing about where the parcel stands
  // leaves our status as it is and only notes the provider's own. The same update applied twice ends the same
  // way, and tells the owner again, so a delivery that failed halfway is safe to repeat. A shipment that was cancelled
  // stays cancelled: its record may already have a new booking, which a late update for the old parcel must never
  // move, so the update is refused and the owner is not told
  async applyUpdate(accountId: string, update: ProviderShipmentUpdate): Promise<AppliedShipmentUpdate | null> {
    const found = await this.shipments.findByAccountAndAwb(accountId, update.awbNumber);
    if (!found) return null;

    if (found.status === ShipmentStatusValues.CANCELLED) {
      this.logger.warn(`Shipment ${found.id} is cancelled — ${update.providerStatus} for ${update.awbNumber} refused`);
      return { shipmentId: found.id, status: found.status, moved: false, ignoredReason: CANCELLED_REASON };
    }

    const occurredAt = update.occurredAt ?? new Date();
    const moved = await this.database.runInTransaction(async () => {
      const shipment = await this.shipments.lockById(found.id);
      // Cancelled between the read above and the lock
      if (!shipment || shipment.status === ShipmentStatusValues.CANCELLED) return null;

      if (shipment.statusAt && shipment.statusAt > occurredAt) {
        this.logger.log(
          `Shipment ${shipment.id} kept ${shipment.status} — ${update.providerStatus} is an older update`,
        );
        return null;
      }

      const status = update.status ?? shipment.status;
      const row = await this.shipments.update(shipment.id, {
        status,
        statusAt: occurredAt,
        providerStatus: update.providerStatus,
        ...statusTimes(shipment, status, occurredAt),
      });
      this.logger.log(`Shipment ${shipment.id} ${shipment.status} → ${status} (${update.providerStatus})`);
      return row;
    });
    if (!moved) return { shipmentId: found.id, status: found.status, moved: false, ignoredReason: null };

    // After the commit, so the owner is never told of a status that was rolled back. A failure here fails the
    // update as a whole, and its redelivery publishes again
    if (update.status) await this.publishStatus(moved, occurredAt);
    return { shipmentId: moved.id, status: moved.status, moved: true, ignoredReason: null };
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
