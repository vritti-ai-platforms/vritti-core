import { IsInt, IsNumber, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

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
}
