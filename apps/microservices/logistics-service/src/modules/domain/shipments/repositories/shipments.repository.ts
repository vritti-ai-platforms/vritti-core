import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, desc, eq, ne } from '@vritti/api-sdk/drizzle-orm';
import { type NewShipment, type Shipment, ShipmentStatusValues, shipmentPackages, shipments } from '@/db/schema';

@Injectable()
export class ShipmentsDomainRepository extends PrimaryBaseRepository<typeof shipments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, shipments);
  }

  // The webhook correlation key — a provider update names its tracking number, not our shipment. Unique within an
  // account, and RLS scopes it to the organization
  async findByAccountAndAwb(accountId: string, awbNumber: string): Promise<Shipment | undefined> {
    return this.model.findFirst({ where: { accountId, awbNumber } });
  }

  // Finds the account's shipment that carries a package under this tracking number, with that package's sequence
  async findByAccountAndPackageAwb(
    accountId: string,
    awbNumber: string,
  ): Promise<{ shipment: Shipment; sequence: number } | undefined> {
    const [row] = await this.db
      .select({ shipment: shipments, sequence: shipmentPackages.sequence })
      .from(shipmentPackages)
      .innerJoin(shipments, eq(shipments.id, shipmentPackages.shipmentId))
      .where(and(eq(shipmentPackages.awbNumber, awbNumber), eq(shipments.accountId, accountId)))
      .orderBy(desc(shipments.createdAt))
      .limit(1);
    return row;
  }

  // Inserts the shipment unless the organization already holds one under the same idempotency key. One statement, so
  // two presses of the same booking cannot both pass a check and then race on the constraint
  async insertIfNew(data: NewShipment): Promise<Shipment | undefined> {
    const [row] = (await this.db
      .insert(shipments)
      .values(data)
      .onConflictDoNothing({ target: [shipments.organizationId, shipments.idempotencyKey] })
      .returning()) as Shipment[];
    return row;
  }

  // The shipment a caller already opened under this idempotency key; RLS scopes it to the organization
  async findByIdempotencyKey(idempotencyKey: string): Promise<Shipment | undefined> {
    return this.model.findFirst({ where: { idempotencyKey } });
  }

  // Every shipment opened for a record, newest first — a cancelled one stays, so a record may hold several
  async findByTarget(targetId: string): Promise<Shipment[]> {
    return this.model.findMany({ where: { targetId }, orderBy: { createdAt: 'desc' } });
  }

  // The record's shipment that is booked or on its way, if it has one. A cancelled one was called off, so its
  // record may be booked again
  async findLiveByTarget(targetId: string): Promise<Shipment | undefined> {
    const [row] = (await this.db
      .select()
      .from(shipments)
      .where(and(eq(shipments.targetId, targetId), ne(shipments.status, ShipmentStatusValues.CANCELLED)))
      .orderBy(desc(shipments.createdAt))
      .limit(1)) as Shipment[];
    return row;
  }

  // Reads the shipment and holds its row until the surrounding transaction ends, so two updates for the same parcel
  // cannot both act on the status they read
  async lockById(id: string): Promise<Shipment | undefined> {
    const [row] = (await this.db.select().from(shipments).where(eq(shipments.id, id)).for('update')) as Shipment[];
    return row;
  }
}
