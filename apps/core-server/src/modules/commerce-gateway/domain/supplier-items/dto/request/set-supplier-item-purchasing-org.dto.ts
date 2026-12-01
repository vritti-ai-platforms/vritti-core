import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsPositive, Max, Min, ValidateIf } from 'class-validator';

export class SetSupplierItemPurchasingOrgDto {
  @ApiPropertyOptional({
    description: "The purchasing organization's own lead time in whole days; null follows the organization default",
    minimum: 0,
    maximum: 365,
    nullable: true,
    type: Number,
  })
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(365)
  leadTimeDays: number | null;

  @ApiPropertyOptional({
    description: "The purchasing organization's own minimum order quantity; null follows the organization default",
    nullable: true,
    type: Number,
  })
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  minOrderQuantity: number | null;
}
