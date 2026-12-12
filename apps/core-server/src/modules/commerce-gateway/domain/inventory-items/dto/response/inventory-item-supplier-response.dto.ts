import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class InventoryItemSupplierResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() supplierId: string;
  @ApiProperty({ nullable: true }) supplierName: string | null;
  @ApiProperty({ nullable: true }) supplierCode: string | null;
  @ApiProperty({ nullable: true }) supplierItemCode: string | null;
  @ApiProperty({ nullable: true }) supplierItemName: string | null;
  @ApiProperty({ type: CurrencyAmountDto, nullable: true }) unitPrice: CurrencyAmountDto | null;
  @ApiProperty() uomId: string;
  @ApiProperty() uomSymbol: string;
  @ApiProperty({ description: 'Number of sites the supplier item is set up at' }) siteCount: number;
  @ApiProperty({ nullable: true }) minOrderQuantity: number | null;
  @ApiProperty({
    description: "Lead time in whole days in force in the site's purchasing org; null when unknown",
    minimum: 0,
    maximum: 365,
    type: Number,
    nullable: true,
  })
  leadTimeDays: number | null;
  @ApiProperty() isPreferred: boolean;
  @ApiProperty({ description: 'Whether buying the item from this supplier at the site is blocked' }) isBlocked: boolean;
  @ApiProperty({ nullable: true, type: String }) validFrom: string | null;
  @ApiProperty({ nullable: true, type: String }) validTo: string | null;
}

export class InventoryItemSupplierTableResponseDto extends TableResponseDto<InventoryItemSupplierResponseDto> {
  @ApiProperty({ type: [InventoryItemSupplierResponseDto] })
  declare result: InventoryItemSupplierResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
