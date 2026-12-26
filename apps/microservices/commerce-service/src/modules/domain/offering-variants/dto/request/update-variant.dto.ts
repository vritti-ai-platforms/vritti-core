import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateVariantDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalSku?: string | null;

  @IsOptional()
  @IsUUID('7')
  salesUomId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  // The MRP of the item a variant made of one item is sold under; its amount for one sales unit is worked out from
  // it. Null clears the variant's MRP
  @IsOptional()
  @IsUUID('7')
  inventoryItemMrpId?: string | null;

  // The MRP of one sales unit entered by hand, for a variant made of several items. Null clears the variant's MRP
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto | null;
}
