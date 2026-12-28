import { countedOf } from '@domain/delivery-allocations/counted-stock';
import { freeAmount, inPickOrder, isSerialTracked } from '@domain/delivery-allocations/delivery-stock-plan';
import {
  DeliveryAllocationsDomainRepository,
  notPackedLeftQuantity,
  notPackedWalkingOrder,
  type PickAllocationRow,
} from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import {
  DeliveryPackageDto,
  DeliveryPackageItemDto,
  DeliveryPackageMaterialDto,
  type MaterialSource,
} from '@domain/delivery-packages/dto/entity/delivery-package.dto';
import { DeliveryPackagesDomainService } from '@domain/delivery-packages/services/delivery-packages.service';
import {
  InventoryItemQuantsDomainRepository,
  type PickQuantRow,
} from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { OutboundDeliveryNotPackedRowDto } from '@domain/outbound-deliveries/dto/entity/outbound-delivery-not-packed-row.dto';
import type {
  OutboundDeliveryPackagingDto,
  OutboundDeliveryPickComponentDto,
  OutboundDeliveryPickDto,
  OutboundDeliveryPickListDto,
  OutboundDeliveryPickLocationDto,
} from '@domain/outbound-deliveries/dto/entity/outbound-delivery-pick-list.dto';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type InventoryItemSerial,
  inventoryItemLots,
  inventoryItemSerials,
  inventoryItems,
  locations,
  outboundDeliveryItems,
} from '@/db/schema';

// The pick list crosses what the delivery carries, what each line is made of and where that stock sits, so it is composed
// here rather than inside any one domain
@Injectable()
export class OutboundDeliveriesPackingService {
  private static readonly NOT_PACKED_SEARCH_FIELD_MAP: FieldMap = {
    name: { column: inventoryItems.name, type: 'string' },
    sku: { column: inventoryItems.sku, type: 'string' },
    lineName: { column: outboundDeliveryItems.name, type: 'string' },
    lotNumber: { column: inventoryItemLots.lotNumber, type: 'string' },
    serialNumber: { column: inventoryItemSerials.serialNumber, type: 'string' },
  };
  private static readonly NOT_PACKED_SORT_FIELD_MAP: FieldMap = {
    name: { column: inventoryItems.name, type: 'string' },
    locationName: { column: locations.name, type: 'string' },
    leftQuantity: { column: notPackedLeftQuantity, type: 'number' },
  };

  constructor(
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
    private readonly packagesService: DeliveryPackagesDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // What to pick for the delivery and where. Each line's picks are the stock set aside for it — fixed when it was set
  // aside, so the list does not shift under whoever packs. Beside them: what the line is made of, with how much of each
  // stock item it needs and every location holding that item now
  async pickList(deliveryId: string): Promise<OutboundDeliveryPickListDto> {
    const delivery = await this.allocationsRepository.findDelivery(deliveryId);
    if (!delivery) throw new NotFoundException('Delivery not found.');

    const items = await this.allocationsRepository.findItems(deliveryId);
    const components = await this.allocationsRepository.findItemComponents(deliveryId);
    const allocations = await this.allocationsRepository.findPickAllocations(deliveryId);
    // Material held for a package shows with its package, so only packaging added to the whole delivery is listed apart
    const packaging = allocations.filter((row) => !row.outboundDeliveryItemId && !row.deliveryPackageMaterialId);
    const packages = await this.packagesService.findAllByDeliveryId(deliveryId);
    const packageIds = packages.map((pkg) => pkg.id);
    const [packageItems, materials] = await Promise.all([
      this.packagesService.findItems(packageIds),
      this.packagesService.findMaterials(packageIds),
    ]);
    const packedOf = new Map<string, Decimal>();
    for (const packed of packageItems) {
      packedOf.set(
        packed.deliveryAllocationId,
        (packedOf.get(packed.deliveryAllocationId) ?? new Decimal(0)).plus(packed.quantity),
      );
    }
    const toPick = (row: PickAllocationRow) => toPickDto(row, packedOf.get(row.id)?.toNumber() ?? 0);
    const inventoryItemIds = [...new Set([...components, ...packaging].map((row) => row.inventoryItemId))];
    const [factors, pickItems, quants] = await Promise.all([
      this.uomConversionsService.resolveFactors(
        components.map((component) => ({ inventoryItemId: component.inventoryItemId, uomId: component.uomId })),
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
    const locationsByItem = new Map<string, OutboundDeliveryPickLocationDto[]>();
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
      deliveryId,
      lines: items.map((item) => ({
        itemId: item.id,
        name: item.name,
        code: item.code ?? null,
        quantity: item.quantity,
        allocatedQuantity: item.allocatedQuantity,
        picks: allocations.filter((row) => row.outboundDeliveryItemId === item.id).map(toPick),
        components: components
          .filter((component) => component.deliveryItemId === item.id)
          .map((component): OutboundDeliveryPickComponentDto => {
            const pickItem = pickItemById.get(component.inventoryItemId);
            const factor = factors.get(component.inventoryItemId, component.uomId);
            const byPiece = pickItem?.pieceUomId === component.uomId;
            // Counted in pieces, the line needs so many of them; what they weigh depends on the batch
            const perUnit = byPiece ? 1 : pickItem?.pieceUomId ? undefined : factor;
            return {
              inventoryItemId: component.inventoryItemId,
              name: component.inventoryItemName,
              sku: component.inventoryItemSku,
              requiredQuantity: perUnit
                ? new Decimal(item.quantity).times(component.quantity).times(perUnit).toDecimalPlaces(3).toNumber()
                : null,
              uomSymbol: pickItem?.pieceUomSymbol ?? pickItem?.uomSymbol ?? null,
              weight: byPiece ? pieceWeight(pickItem?.weight, factor) : (pickItem?.weight ?? null),
              locations: locationsByItem.get(component.inventoryItemId) ?? [],
            };
          }),
      })),
      packaging: packaging.map(
        (row): OutboundDeliveryPackagingDto => ({
          ...toPick(row),
          locations: locationsByItem.get(row.inventoryItemId) ?? [],
        }),
      ),
      packages: packages.map((pkg) =>
        DeliveryPackageDto.from(
          pkg,
          delivery.deliveryNumber,
          packageItems
            .filter((packed) => packed.deliveryPackageId === pkg.id)
            .map((packed) =>
              DeliveryPackageItemDto.from(
                packed,
                allocations.find((row) => row.id === packed.deliveryAllocationId),
              ),
            ),
          materials
            .filter((material) => material.deliveryPackageId === pkg.id)
            .map((material) => DeliveryPackageMaterialDto.from(material, findMaterialSource(allocations, material.id))),
        ),
      ),
    };
  }

  // Returns one page of the delivery's picks that still have units to pack, in the order a packer walks the store unless
  // sorted otherwise
  async findNotPackedForTable(
    deliveryId: string,
    state: TableState,
  ): Promise<{ result: OutboundDeliveryNotPackedRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(
      state.sort,
      OutboundDeliveriesPackingService.NOT_PACKED_SORT_FIELD_MAP,
    );
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.allocationsRepository.findNotPacked(deliveryId, {
      where: FilterProcessor.buildSearch(state.search, OutboundDeliveriesPackingService.NOT_PACKED_SEARCH_FIELD_MAP),
      orderBy: [...orderBy, ...notPackedWalkingOrder],
      limit,
      offset,
    });
    return { result: result.map((row) => OutboundDeliveryNotPackedRowDto.from(row)), count };
  }
}

function toPickDto(row: PickAllocationRow, packedQuantity: number): OutboundDeliveryPickDto {
  return {
    allocationId: row.id,
    inventoryItemId: row.inventoryItemId,
    name: row.inventoryItemName,
    sku: row.inventoryItemSku ?? null,
    quantity: countedOf(row).toNumber(),
    uomSymbol: row.packUomSymbol ?? row.uomSymbol,
    weighedQuantity: row.packQty === null ? null : row.quantity,
    weighedUomSymbol: row.packQty === null ? null : row.uomSymbol,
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

// What a piece usually weighs in grams, or null when the item has no weight
function pieceWeight(gramsPerStockUnit: number | null | undefined, stockUnits: Decimal | undefined): number | null {
  if (gramsPerStockUnit == null || stockUnits === undefined) return null;
  return stockUnits.times(gramsPerStockUnit).toDecimalPlaces(3).toNumber();
}

// The location most of a material was taken from, where removing it puts it back unless someone chooses otherwise
function findMaterialSource(allocations: PickAllocationRow[], materialId: string): MaterialSource | undefined {
  const byLocation = new Map<string, { source: MaterialSource; quantity: Decimal }>();
  for (const row of allocations) {
    if (row.deliveryPackageMaterialId !== materialId) continue;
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

function toPickLocation(quant: PickQuantRow, units: InventoryItemSerial[]): OutboundDeliveryPickLocationDto {
  return {
    quantId: quant.quantId,
    locationName: quant.locationName ?? '',
    locationPath: quant.locationPath,
    lotNumber: quant.lotNumber,
    expiryDate: quant.expiryDate,
    availableQuantity: countedOf(freeAmount(quant)).toNumber(),
    serials: units.map((unit) => ({ id: unit.id, serialNumber: unit.serialNumber })),
  };
}
