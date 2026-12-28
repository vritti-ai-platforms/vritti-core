import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class SetSupplierItemPurchasingDataDto {
  @ApiPropertyOptional({
    description:
      "One of the purchasing organization's sites, whose own values override those for every site; none for every site",
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsUUID('7')
  siteId?: string | null;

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

  @ApiPropertyOptional({
    description:
      'The step the supplier sells in: every order is a whole number of these, and so is the minimum; null means any quantity',
    nullable: true,
    type: Number,
  })
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  orderMultiple: number | null;
}
