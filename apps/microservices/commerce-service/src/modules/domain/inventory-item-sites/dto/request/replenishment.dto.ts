import { Equals, IsNumber, Min } from 'class-validator';
import { ReplenishmentMethodValues } from '@/db/schema';
import { SiteItemRefDto } from './site-item-ref.dto';

export class ManualReplenishmentDto extends SiteItemRefDto {
  @Equals(ReplenishmentMethodValues.MANUAL)
  replenishment: typeof ReplenishmentMethodValues.MANUAL;
}

export class ReorderPointReplenishmentDto extends SiteItemRefDto {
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

export type ReplenishmentDto = ManualReplenishmentDto | ReorderPointReplenishmentDto;

export const REPLENISHMENT_DTOS = {
  [ReplenishmentMethodValues.MANUAL]: ManualReplenishmentDto,
  [ReplenishmentMethodValues.REORDER_POINT]: ReorderPointReplenishmentDto,
} as const;
