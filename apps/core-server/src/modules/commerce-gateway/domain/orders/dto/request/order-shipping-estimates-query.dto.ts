import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class OrderShippingEstimatesQueryDto {
  @ApiPropertyOptional({ description: 'The parcel weight to price, in grams. Half a kilo when left out', example: 800 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  weightGrams?: number;
}
