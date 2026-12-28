import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PurchasingDataTargetDto } from './purchasing-data-target.dto';

export class BulkSetSupplierItemPurchasingDataDto {
  @IsUUID('7')
  supplierId: string;

  // The supplier items to set, each at its level
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PurchasingDataTargetDto)
  targets: PurchasingDataTargetDto[];

  // Left as it is when omitted; null hands it back to what it falls back to
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(365)
  leadTimeDays?: number | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  minOrderQuantity?: number | null;

  // The step the supplier sells in: every order is a whole number of these
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  orderMultiple?: number | null;
}
