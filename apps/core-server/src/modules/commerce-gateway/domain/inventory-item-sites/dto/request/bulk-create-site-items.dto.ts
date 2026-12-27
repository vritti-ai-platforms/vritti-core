import { ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  Equals,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { REPLENISHMENT_METHODS, type ReplenishmentMethod } from '../../constants/stock-status.constants';

export class BulkSiteItemDto {
  @ApiProperty({ description: 'The inventory item to add', format: 'uuid' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      "What one stock unit is worth to begin with, in the legal entity's currency; needed where the legal entity keeps standard prices",
  })
  @IsOptional()
  @IsCurrency()
  valuationPrice?: CurrencyAmountDto;
}

// A row whose replenishment names neither method, which fails on it
export class UnknownBulkSiteItemDto extends BulkSiteItemDto {
  @IsIn(REPLENISHMENT_METHODS)
  replenishment: ReplenishmentMethod;
}

export class ManualBulkSiteItemDto extends BulkSiteItemDto {
  @ApiProperty({ description: 'Bought when needed, with no stock levels', enum: ['MANUAL'] })
  @Equals('MANUAL')
  replenishment: 'MANUAL';
}

export class ReorderPointBulkSiteItemDto extends BulkSiteItemDto {
  @ApiProperty({
    description: 'Bought when stock falls to the reorder point, up to the maximum',
    enum: ['REORDER_POINT'],
  })
  @Equals('REORDER_POINT')
  replenishment: 'REORDER_POINT';

  @ApiProperty({
    description: "Stock kept back for demand spikes, in the item's primary unit; from 0 up to the reorder point",
    example: 10,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(999_999_999.999)
  safetyStock: number;

  @ApiProperty({
    description: "The on-hand quantity at or below which the site reorders, in the item's primary unit; above 0",
    example: 20,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(999_999_999.999)
  reorderPoint: number;

  @ApiProperty({
    description: "The most the site should hold, in the item's primary unit; above the reorder point",
    example: 100,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(999_999_999.999)
  maxStock: number;
}

export type BulkCreateSiteItemDto = ManualBulkSiteItemDto | ReorderPointBulkSiteItemDto;

export class BulkCreateSiteItemsDto {
  @ApiPropertyOptional({
    description: "The active purchasing group that buys the items at the site; the organization's default when omitted",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  @ApiProperty({
    description: 'Each item to add with how the site restocks it, each item once',
    type: 'array',
    minItems: 1,
    maxItems: 500,
    items: {
      oneOf: [{ $ref: getSchemaPath(ManualBulkSiteItemDto) }, { $ref: getSchemaPath(ReorderPointBulkSiteItemDto) }],
      discriminator: {
        propertyName: 'replenishment',
        mapping: {
          MANUAL: getSchemaPath(ManualBulkSiteItemDto),
          REORDER_POINT: getSchemaPath(ReorderPointBulkSiteItemDto),
        },
      },
    },
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @ArrayUnique((item: BulkSiteItemDto) => item.inventoryItemId)
  @ValidateNested({ each: true })
  @Type(() => UnknownBulkSiteItemDto, {
    discriminator: {
      property: 'replenishment',
      subTypes: [
        { value: ManualBulkSiteItemDto, name: 'MANUAL' },
        { value: ReorderPointBulkSiteItemDto, name: 'REORDER_POINT' },
      ],
    },
    keepDiscriminatorProperty: true,
  })
  items: BulkCreateSiteItemDto[];
}
