import type { PackagingType, PackagingTypeItem } from '@/db/schema';

export type PackagingTypeItemRow = PackagingTypeItem & {
  inventoryItemName: string;
  inventoryItemSku: string;
  uomSymbol: string;
  uomDecimals: number;
};

export type PackagingTypeMaterial = {
  name: string;
  quantity: number;
  uomSymbol: string | null;
};

export class PackagingTypeItemDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string;
  uomSymbol: string;
  uomDecimals: number;
  quantity: number;

  // Maps a packaging type item row with its inventory item name, SKU and stock unit to a DTO
  static from(row: PackagingTypeItemRow): PackagingTypeItemDto {
    const dto = new PackagingTypeItemDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.inventoryItemSku = row.inventoryItemSku;
    dto.uomSymbol = row.uomSymbol;
    dto.uomDecimals = row.uomDecimals;
    dto.quantity = row.quantity;
    return dto;
  }
}

export class PackagingTypeDto {
  id: string;
  code: string;
  name: string;
  length: number;
  width: number;
  height: number;
  isActive: boolean;
  itemCount: number;
  items: PackagingTypeItemDto[];
  createdAt: string;
  updatedAt: string;

  // Maps a packaging type row, its item count and the items when loaded to a DTO
  static from(entity: PackagingType & { itemCount: number }, items: PackagingTypeItemRow[] = []): PackagingTypeDto {
    const dto = new PackagingTypeDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.length = entity.length;
    dto.width = entity.width;
    dto.height = entity.height;
    dto.isActive = entity.isActive;
    dto.itemCount = Number(entity.itemCount);
    dto.items = items.map((row) => PackagingTypeItemDto.from(row));
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
