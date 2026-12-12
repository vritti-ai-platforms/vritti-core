import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type NewShipmentPackage, type ShipmentPackage, shipmentPackages } from '@/db/schema';

@Injectable()
export class ShipmentPackagesDomainRepository extends PrimaryBaseRepository<typeof shipmentPackages> {
  constructor(database: PrimaryDatabaseService) {
    super(database, shipmentPackages);
  }

  // Inserts a shipment's packages in one statement
  async createMany(rows: NewShipmentPackage[]): Promise<ShipmentPackage[]> {
    if (rows.length === 0) return [];
    return (await this.db.insert(shipmentPackages).values(rows).returning()) as ShipmentPackage[];
  }

  // The packages of several shipments in one read, each shipment's in the order the caller numbered them
  async findByShipmentIds(shipmentIds: string[]): Promise<ShipmentPackage[]> {
    if (shipmentIds.length === 0) return [];
    return (await this.db
      .select()
      .from(shipmentPackages)
      .where(inArray(shipmentPackages.shipmentId, shipmentIds))
      .orderBy(asc(shipmentPackages.sequence), asc(shipmentPackages.id))) as ShipmentPackage[];
  }

  // Sets the tracking number on every package of a shipment
  async setAwbByShipmentId(shipmentId: string, awbNumber: string): Promise<{ count: number }> {
    return this.updateMany(eq(shipmentPackages.shipmentId, shipmentId), { awbNumber });
  }

  // Sets the tracking number on one package of a shipment
  async setAwbByShipmentAndPackage(
    shipmentId: string,
    packageId: string,
    awbNumber: string,
  ): Promise<{ count: number }> {
    return this.updateMany(
      and(eq(shipmentPackages.shipmentId, shipmentId), eq(shipmentPackages.packageId, packageId)) as SQL,
      { awbNumber },
    );
  }
}
