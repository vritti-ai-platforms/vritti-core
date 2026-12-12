import { Injectable } from '@nestjs/common';
import type { ShipmentPackage, ShipmentStatus } from '@/db/schema';
import { ShipmentPackageDto } from '../dto/entity/shipment-package.dto';
import type { ShipmentPackageInputDto } from '../dto/request/shipment-package-input.dto';
import { ShipmentPackagesDomainRepository } from '../repositories/shipment-packages.repository';

@Injectable()
export class ShipmentPackagesDomainService {
  constructor(private readonly repository: ShipmentPackagesDomainRepository) {}

  // Stores the packages a new shipment carries, inside the caller's transaction
  async createForShipment(shipmentId: string, packages: ShipmentPackageInputDto[]): Promise<ShipmentPackage[]> {
    return this.repository.createMany(
      packages.map((item) => ({
        shipmentId,
        packageId: item.packageId,
        sequence: item.sequence,
        weightGrams: item.weightGrams,
        lengthCm: item.lengthCm ?? null,
        widthCm: item.widthCm ?? null,
        heightCm: item.heightCm ?? null,
        chargedWeightGrams: item.chargedWeightGrams,
      })),
    );
  }

  // Gives a shipment's only package the shipment's own tracking number
  async assignShipmentAwb(shipmentId: string, awbNumber: string): Promise<void> {
    await this.repository.setAwbByShipmentId(shipmentId, awbNumber);
  }

  // Gives each package of a shipment the tracking number the provider booked it under
  async assignPackageAwbs(shipmentId: string, booked: { packageId: string; awbNumber: string }[]): Promise<void> {
    for (const item of booked) {
      await this.repository.setAwbByShipmentAndPackage(shipmentId, item.packageId, item.awbNumber);
    }
  }

  // Sets where one package stands and when the provider says it got there
  async setStatus(id: string, status: ShipmentStatus, statusAt: Date): Promise<void> {
    await this.repository.update(id, { status, statusAt });
  }

  // The packages of each shipment, by sequence, in one read; a shipment booked without packages has no entry
  async findByShipmentIds(shipmentIds: string[]): Promise<Map<string, ShipmentPackageDto[]>> {
    const rows = await this.repository.findByShipmentIds(shipmentIds);
    const byShipment = new Map<string, ShipmentPackageDto[]>();
    for (const row of rows) {
      const own = byShipment.get(row.shipmentId) ?? [];
      own.push(ShipmentPackageDto.from(row));
      byShipment.set(row.shipmentId, own);
    }
    return byShipment;
  }

  // The packages of one shipment, by sequence; none for a shipment booked without packages
  async findByShipmentId(shipmentId: string): Promise<ShipmentPackageDto[]> {
    const rows = await this.repository.findByShipmentIds([shipmentId]);
    return rows.map((row) => ShipmentPackageDto.from(row));
  }
}
