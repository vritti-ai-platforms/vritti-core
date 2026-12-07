import {
  InventoryItemQuantsDomainRepository,
  type PickQuantRow,
} from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { OfferingBomDomainRepository } from '@domain/offering-bom/repositories/offering-bom.repository';
import { inPickOrder, isSerialTracked } from '@domain/order-allocations/order-stock-plan';
import {
  type MaterialSource,
  OrderPackageDto,
  OrderPackageItemDto,
  OrderPackageMaterialDto,
} from '@domain/order-packages/dto/entity/order-package.dto';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type {
  OrderPackagingDto,
  OrderPickComponentDto,
  OrderPickDto,
  OrderPickListDto,
  OrderPickLocationDto,
} from '@domain/orders/dto/entity/order-pick-list.dto';
import { OrdersDomainRepository, type PickAllocationRow } from '@domain/orders/repositories/orders.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { InventoryItemSerial } from '@/db/schema';

// The pick list crosses what was ordered, what each variant is made of and where that stock sits, so it is composed
// here rather than inside any one domain
@Injectable()
export class OrdersPackingService {
  constructor(
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly bomRepository: OfferingBomDomainRepository,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // What to pick for the order and where. Each line's picks are the stock set aside for it — fixed when it was set
  // aside, so the list does not shift under whoever packs. Beside them: the line's bill of materials with how much of
  // each stock item it needs and every location holding that item now
  async pickList(orderId: string): Promise<OrderPickListDto> {
    const order = await this.ordersRepository.findById(orderId);
    if (!order) throw new NotFoundException('Order not found.');

    const items = await this.ordersRepository.findItemsByOrderId(orderId);
    const bomLines = await this.bomRepository.findLines([...new Set(items.map((item) => item.offeringVariantId))]);
    const allocations = await this.ordersRepository.findPickAllocations(orderId);
    // Material held for a package shows with its package, so only packaging added to the whole order is listed apart
    const packaging = allocations.filter((row) => !row.orderItemId && !row.orderPackageInventoryItemId);
    const packages = await this.packagesService.findAllByOrderId(orderId);
    const packageIds = packages.map((pkg) => pkg.id);
    const [packageItems, materials] = await Promise.all([
      this.packagesService.findItems(packageIds),
      this.packagesService.findMaterials(packageIds),
    ]);
    const packedOf = new Map<string, Decimal>();
    for (const packed of packageItems) {
      packedOf.set(packed.allocationId, (packedOf.get(packed.allocationId) ?? new Decimal(0)).plus(packed.quantity));
    }
    const toPick = (row: PickAllocationRow) => toPickDto(row, packedOf.get(row.id)?.toNumber() ?? 0);
    const inventoryItemIds = [...new Set([...bomLines, ...packaging].map((row) => row.inventoryItemId))];
    const [factors, pickItems, quants] = await Promise.all([
      this.uomConversionsService.resolveFactors(
        bomLines.map((line) => ({ inventoryItemId: line.inventoryItemId, uomId: line.uomId })),
      ),
      this.quantsRepository.findPickItems(inventoryItemIds),
      this.quantsRepository.findPickQuants(inventoryItemIds),
    ]);
    const pickItemById = new Map(pickItems.map((item) => [item.inventoryItemId, item]));

    const freeUnits = await this.quantsRepository.findAvailableSerials(
      quants
        .filter((quant) => isSerialTracked(pickItemById.get(quant.inventoryItemId)?.tracking))
        .map((quant) => quant.quantId),
    );
    const locationsByItem = new Map<string, OrderPickLocationDto[]>();
    for (const [inventoryItemId, pickItem] of pickItemById) {
      const own = quants.filter((quant) => quant.inventoryItemId === inventoryItemId);
      locationsByItem.set(
        inventoryItemId,
        inPickOrder(own, pickItem.pickStrategy).map((quant) =>
          toPickLocation(
            quant,
            freeUnits.filter((unit) => unit.inventoryItemQuantId === quant.quantId),
          ),
        ),
      );
    }

    return {
      orderId,
      lines: items.map((item) => ({
        itemId: item.id,
        name: item.name,
        code: item.code ?? null,
        quantity: item.quantity,
        allocatedQuantity: item.allocatedQuantity,
        picks: allocations.filter((row) => row.orderItemId === item.id).map(toPick),
        components: bomLines
          .filter((line) => line.variantId === item.offeringVariantId)
          .map((line): OrderPickComponentDto => {
            const factor = factors.get(line.inventoryItemId, line.uomId);
            return {
              inventoryItemId: line.inventoryItemId,
              name: line.inventoryItemName,
              sku: line.inventoryItemSku ?? null,
              requiredQuantity: factor
                ? new Decimal(item.quantity).times(line.quantity).times(factor).toDecimalPlaces(3).toNumber()
                : null,
              uomSymbol: pickItemById.get(line.inventoryItemId)?.uomSymbol ?? null,
              weight: pickItemById.get(line.inventoryItemId)?.weight ?? null,
              locations: locationsByItem.get(line.inventoryItemId) ?? [],
            };
          }),
      })),
      packaging: packaging.map(
        (row): OrderPackagingDto => ({ ...toPick(row), locations: locationsByItem.get(row.inventoryItemId) ?? [] }),
      ),
      packages: packages.map((pkg) =>
        OrderPackageDto.from(
          pkg,
          order.orderNumber,
          packageItems
            .filter((packed) => packed.orderPackageId === pkg.id)
            .map((packed) =>
              OrderPackageItemDto.from(
                packed,
                allocations.find((row) => row.id === packed.allocationId),
              ),
            ),
          materials
            .filter((material) => material.orderPackageId === pkg.id)
            .map((material) => OrderPackageMaterialDto.from(material, findMaterialSource(allocations, material.id))),
        ),
      ),
    };
  }
}

function toPickDto(row: PickAllocationRow, packedQuantity: number): OrderPickDto {
  return {
    allocationId: row.id,
    inventoryItemId: row.inventoryItemId,
    name: row.inventoryItemName,
    sku: row.inventoryItemSku ?? null,
    quantity: row.quantity,
    uomSymbol: row.uomSymbol ?? null,
    quantId: row.quantId,
    locationName: row.locationName ?? '',
    locationPath: row.locationPath,
    lotNumber: row.lotNumber,
    expiryDate: row.expiryDate,
    serialId: row.serialId,
    serialNumber: row.serialNumber,
    packedAt: row.packedAt?.toISOString() ?? null,
    issuedAt: row.issuedAt?.toISOString() ?? null,
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    zoneName: row.zoneName,
    zoneSortOrder: row.zoneSortOrder,
    locationSortOrder: row.locationSortOrder ?? 0,
    packedQuantity,
  };
}

// The location most of a material was taken from, where removing it puts it back unless someone chooses otherwise
function findMaterialSource(allocations: PickAllocationRow[], materialId: string): MaterialSource | undefined {
  const byLocation = new Map<string, { source: MaterialSource; quantity: Decimal }>();
  for (const row of allocations) {
    if (row.orderPackageInventoryItemId !== materialId) continue;
    const entry = byLocation.get(row.locationId) ?? {
      source: { locationId: row.locationId, locationName: row.locationName },
      quantity: new Decimal(0),
    };
    entry.quantity = entry.quantity.plus(row.quantity);
    byLocation.set(row.locationId, entry);
  }
  let most: { source: MaterialSource; quantity: Decimal } | undefined;
  for (const entry of byLocation.values()) if (!most || entry.quantity.greaterThan(most.quantity)) most = entry;
  return most?.source;
}

function toPickLocation(quant: PickQuantRow, units: InventoryItemSerial[]): OrderPickLocationDto {
  return {
    quantId: quant.quantId,
    locationName: quant.locationName ?? '',
    locationPath: quant.locationPath,
    lotNumber: quant.lotNumber,
    expiryDate: quant.expiryDate,
    availableQuantity: new Decimal(quant.quantity).minus(quant.reservedQuantity).toNumber(),
    serials: units.map((unit) => ({ id: unit.id, serialNumber: unit.serialNumber })),
  };
}
