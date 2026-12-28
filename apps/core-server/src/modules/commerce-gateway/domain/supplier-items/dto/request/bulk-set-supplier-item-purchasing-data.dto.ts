import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PurchasingDataTargetDto } from './purchasing-data-target.dto';

export class BulkSetSupplierItemPurchasingDataDto {
  @ApiProperty({
    type: [PurchasingDataTargetDto],
    description: "The supplier's items to set purchasing data for, each at one site or every site",
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PurchasingDataTargetDto)
  targets: PurchasingDataTargetDto[];

  @ApiPropertyOptional({
    description: 'Lead time in whole days; left as it is when omitted, null hands it back to what it falls back to',
    minimum: 0,
    maximum: 365,
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(365)
  leadTimeDays?: number | null;

  @ApiPropertyOptional({
    description: 'Minimum order quantity; left as it is when omitted, null hands it back to what it falls back to',
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  minOrderQuantity?: number | null;

  @ApiPropertyOptional({
    description:
      'The step the supplier sells in: every order is a whole number of these, and so is the minimum; null means any quantity. Left as it is when omitted',
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  orderMultiple?: number | null;
}
