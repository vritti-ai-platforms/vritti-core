import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateVariantDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @Trim()
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalSku?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('7')
  salesUomId?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID('7')
  taxClassId?: string | null;

  @ApiPropertyOptional({ description: 'Refused until the bill of materials satisfies the fulfilment type' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description:
      'For a variant made of one item: the MRP of that item it is sold under. Its amount for one sales unit is worked out from it and kept on the variant. Null clears the variant’s MRP',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  inventoryItemMrpId?: string | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      'For a variant made of several items: the MRP of one sales unit, entered by hand. Null clears the variant’s MRP',
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto | null;
}
