import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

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

  @ApiPropertyOptional({
    description: 'Percent less than ordered that still completes a delivery; null follows the supplier buying terms',
    minimum: 0,
    maximum: 100,
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  underDeliveryTolerancePct?: number | null;

  @ApiPropertyOptional({
    description:
      'Percent more than ordered that is accepted; null, with any quantity off, follows the supplier buying terms',
    minimum: 0,
    maximum: 999,
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999)
  overDeliveryTolerancePct?: number | null;

  @ApiPropertyOptional({
    description: 'Whether any quantity over what is ordered is accepted; leave out the percentage with it',
  })
  @IsOptional()
  @IsBoolean()
  unlimitedOverDelivery?: boolean;
}
