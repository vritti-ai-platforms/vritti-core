import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateSiteInventoryItemDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Item name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Item SKU' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  sku?: string;

  @ApiPropertyOptional({
    description: 'Item type',
    enum: ['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'],
  })
  @IsOptional()
  @IsEnum(['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'])
  type?: string;

  @ApiPropertyOptional({ description: 'Category ID' })
  @IsOptional()
  @IsUUID('7')
  categoryId?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Unit of measure ID' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({
    description: 'Pick strategy for lot/serial tracked items',
    enum: ['NONE', 'FIFO', 'FEFO'],
    default: 'NONE',
  })
  @IsOptional()
  @IsEnum(['NONE', 'FIFO', 'FEFO'])
  pickStrategy?: 'NONE' | 'FIFO' | 'FEFO';

  @ApiPropertyOptional({ description: 'Tax class the goods are bought under' })
  @IsOptional()
  @IsUUID('7')
  taxClassId?: string;

  @Trim()
  @ApiPropertyOptional({
    description: 'Commodity code (HS or a national tariff code) for tax reporting',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Default MRP (site currency)', nullable: true })
  @IsOptional()
  @IsCurrency()
  defaultMrp?: CurrencyAmountDto | null;
}
