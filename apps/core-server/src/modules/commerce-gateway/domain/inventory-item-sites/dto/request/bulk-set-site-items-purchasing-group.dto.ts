import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, IsUUID } from 'class-validator';
import { PurchasingGroupChoiceDto } from './purchasing-group-choice.dto';

export class BulkSetSiteItemsPurchasingGroupDto extends PurchasingGroupChoiceDto {
  @ApiProperty({
    description: "Every row the site stock table's saved filters and search match, rather than the ticked ones",
  })
  @IsBoolean()
  allMatching: boolean;

  @ApiProperty({
    type: [String],
    description: 'The ticked inventory items while not setting all matching',
    maxItems: 500,
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('7', { each: true })
  inventoryItemIds: string[];

  @ApiProperty({
    type: [String],
    description: 'The inventory items unticked while setting all matching',
    maxItems: 500,
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('7', { each: true })
  excludedIds: string[];
}
