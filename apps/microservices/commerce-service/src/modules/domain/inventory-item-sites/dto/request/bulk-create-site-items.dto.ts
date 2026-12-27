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
  Min,
  ValidateNested,
} from 'class-validator';
import { type ReplenishmentMethod, ReplenishmentMethodValues } from '@/db/schema';

// The most items one bulk add takes
export const BULK_ADD_TO_SITE_LIMIT = 500;

export class BulkSiteItemDto {
  @IsUUID('7')
  inventoryItemId: string;

  // What the site values a stock unit at to begin with; needed where the legal entity keeps standard prices
  @IsOptional()
  @IsCurrency()
  valuationPrice?: CurrencyAmountDto;
}

// A row whose replenishment names neither method, which fails on it
export class UnknownBulkSiteItemDto extends BulkSiteItemDto {
  @IsIn(Object.values(ReplenishmentMethodValues))
  replenishment: ReplenishmentMethod;
}

export class ManualBulkSiteItemDto extends BulkSiteItemDto {
  @Equals(ReplenishmentMethodValues.MANUAL)
  replenishment: typeof ReplenishmentMethodValues.MANUAL;
}

export class ReorderPointBulkSiteItemDto extends BulkSiteItemDto {
  @Equals(ReplenishmentMethodValues.REORDER_POINT)
  replenishment: typeof ReplenishmentMethodValues.REORDER_POINT;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  safetyStock: number;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  reorderPoint: number;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  maxStock: number;
}

export type BulkCreateSiteItemDto = ManualBulkSiteItemDto | ReorderPointBulkSiteItemDto;

export class BulkCreateSiteItemsDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // Each picked item with how the site restocks it
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_TO_SITE_LIMIT)
  @ArrayUnique((item: BulkSiteItemDto) => item.inventoryItemId)
  @ValidateNested({ each: true })
  @Type(() => UnknownBulkSiteItemDto, {
    discriminator: {
      property: 'replenishment',
      subTypes: [
        { value: ManualBulkSiteItemDto, name: ReplenishmentMethodValues.MANUAL },
        { value: ReorderPointBulkSiteItemDto, name: ReplenishmentMethodValues.REORDER_POINT },
      ],
    },
    keepDiscriminatorProperty: true,
  })
  items: BulkCreateSiteItemDto[];
}
