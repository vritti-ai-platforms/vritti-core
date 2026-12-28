import { IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class SetSupplierItemPurchasingDataDto {
  @IsUUID('7')
  supplierItemId: string;

  // One of the purchasing org's sites, whose own values override those for every site there; none for every site
  @IsOptional()
  @IsUUID('7')
  siteId?: string | null;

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
}
