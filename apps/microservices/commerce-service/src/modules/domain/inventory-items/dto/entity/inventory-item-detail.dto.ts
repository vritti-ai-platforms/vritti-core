import type { InventoryItem, ItemFigureEntries } from '@/db/schema';
import type { InventoryItemNames } from '../../repositories/inventory-items.repository';
import { InventoryItemDto } from './inventory-item.dto';

export class InventoryItemDetailDto extends InventoryItemDto {
  // What the item weighs and measures as it was entered; the figures beside it are in grams, millilitres and millimetres
  figures: ItemFigureEntries;

  static fromDetail(
    row: InventoryItem & InventoryItemNames,
    figures: ItemFigureEntries,
    canDelete: boolean,
  ): InventoryItemDetailDto {
    return Object.assign(new InventoryItemDetailDto(), InventoryItemDto.from(row, canDelete), { figures });
  }
}
