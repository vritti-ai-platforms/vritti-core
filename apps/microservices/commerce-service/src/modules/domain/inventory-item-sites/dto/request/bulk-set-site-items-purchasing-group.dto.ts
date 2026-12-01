import type { TableState } from '@vritti/api-sdk/data-table';
import { ArrayMaxSize, IsArray, IsBoolean, IsObject, IsOptional, IsUUID } from 'class-validator';
import { PurchasingGroupChoiceDto } from './purchasing-group-choice.dto';

export class BulkSetSiteItemsPurchasingGroupDto extends PurchasingGroupChoiceDto {
  // Every row the table's saved filters and search match, rather than the ticked ones
  @IsBoolean()
  allMatching: boolean;

  // The ticked rows while not setting all matching
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('7', { each: true })
  inventoryItemIds: string[];

  // The rows unticked while setting all matching
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('7', { each: true })
  excludedIds: string[];

  // The site stock table's saved filters and search, which core attaches when setting all matching
  @IsOptional()
  @IsObject()
  state?: Pick<TableState, 'filters' | 'search'>;
}
