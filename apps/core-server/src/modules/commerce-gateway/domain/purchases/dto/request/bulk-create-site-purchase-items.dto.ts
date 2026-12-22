import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsOptional,
  Matches,
  ValidateNested,
} from 'class-validator';
import { BULK_ADD_LIMIT, BulkPurchaseItemDto } from './bulk-create-purchase-items.dto';

export class BulkCreateSitePurchaseItemsDto {
  @ApiProperty({
    type: [BulkPurchaseItemDto],
    description: 'Each picked item with its quantity; every item at most once',
    maxItems: BULK_ADD_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @ValidateNested({ each: true })
  @Type(() => BulkPurchaseItemDto)
  items: BulkPurchaseItemDto[];

  @ApiPropertyOptional({ description: 'Day every item added is needed by (YYYY-MM-DD)', example: '2026-12-30' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string;
}
