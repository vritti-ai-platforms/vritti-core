import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber, Max, Min } from 'class-validator';

export class ManualReplenishmentDto {
  @ApiProperty({ description: 'Bought when needed, with no stock levels', enum: ['MANUAL'] })
  @Equals('MANUAL')
  replenishment: 'MANUAL';
}

export class ReorderPointReplenishmentDto {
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

export type ReplenishmentDto = ManualReplenishmentDto | ReorderPointReplenishmentDto;

export const REPLENISHMENT_DTOS = {
  MANUAL: ManualReplenishmentDto,
  REORDER_POINT: ReorderPointReplenishmentDto,
} as const;
