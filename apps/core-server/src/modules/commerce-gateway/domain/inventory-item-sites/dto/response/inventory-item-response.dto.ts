import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class SiteInventoryItemResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ enum: ['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'] })
  type: string;

  @ApiProperty({ enum: ['QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL'] })
  tracking: 'QUANTITY' | 'LOT' | 'LOT_SERIAL' | 'SERIAL';

  @ApiProperty({ enum: ['NONE', 'FIFO', 'FEFO'], default: 'NONE' })
  pickStrategy: 'NONE' | 'FIFO' | 'FEFO';

  @ApiProperty()
  categoryId: string;

  @ApiProperty()
  categoryName: string;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiProperty()
  uomId: string;

  @ApiProperty()
  uomSymbol: string;

  @ApiProperty({ description: "Whether the item's primary unit can be counted in fractions" })
  uomAllowDecimal: boolean;

  @ApiProperty({ description: 'Unit the item is displayed in; its primary unit until changed' })
  displayUomId: string;

  @ApiProperty()
  displayUomSymbol: string;

  @ApiProperty({
    description:
      'Whether quantities break down through every pack between the display and primary unit (9 box + 5 strip + 2 tab) instead of the display unit and the primary units left over (9 box + 52 tab)',
  })
  cascadeUnits: boolean;

  @ApiProperty({ description: 'Tax class the goods are bought under' })
  taxClassId: string;

  @ApiProperty()
  taxClassName: string;

  @ApiPropertyOptional({
    description: 'Commodity code (HS or a national tariff code) for tax reporting',
    nullable: true,
  })
  commodityCode: string | null;

  @ApiPropertyOptional({ type: () => CurrencyAmountDto, description: 'Default MRP (site currency)', nullable: true })
  defaultMrp: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Whether this item can be deleted' })
  canDelete: boolean;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
