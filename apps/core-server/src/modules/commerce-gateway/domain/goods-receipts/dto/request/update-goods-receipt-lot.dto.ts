import { BatchSizeDto } from '@commerce/uom/dto/request/batch-size.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { Type } from 'class-transformer';
import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { FieldPermission } from '@/rbac/decorators';

export class UpdateGoodsReceiptLotDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Lot number' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lotNumber?: string;

  @ApiPropertyOptional({ description: 'Manufacturing date', nullable: true })
  @IsOptional()
  @IsDateString()
  manufacturingDate?: string | null;

  @ApiPropertyOptional({ description: 'Expiry date (cannot be cleared once set)' })
  @IsOptional()
  @IsDateString()
  @IsNotEmpty()
  expiryDate?: string;

  @FieldPermission([SITE_INVENTORY_ITEMS.mrp.edit])
  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Printed MRP per primary unit (site currency)',
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    type: () => BatchSizeDto,
    description: 'What the batch was measured at; required for an item with a unit whose size varies by batch',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => BatchSizeDto)
  size?: BatchSizeDto;
}
