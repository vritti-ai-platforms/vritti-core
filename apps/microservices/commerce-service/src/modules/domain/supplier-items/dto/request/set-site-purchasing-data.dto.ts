import { IsBoolean, IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class SetSitePurchasingDataDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  supplierItemId: string;

  // A purchasing org serving the site, whose values for every site the site's own override
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(365)
  leadTimeDays: number | null;

  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  minOrderQuantity: number | null;

  // The step the supplier sells in: every order is a whole number of these
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  orderMultiple: number | null;

  // How much less than ordered still completes a delivery, in percent; null for the supplier's own
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  underDeliveryTolerancePct?: number | null;

  // How much more than ordered is accepted, in percent, or any quantity; neither for the supplier's own
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999)
  overDeliveryTolerancePct?: number | null;

  @IsOptional()
  @IsBoolean()
  unlimitedOverDelivery?: boolean;
}
