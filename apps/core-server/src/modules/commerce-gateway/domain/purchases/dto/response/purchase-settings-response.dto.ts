import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PurchaseSettingsResponseDto {
  @ApiProperty()
  siteId: string;

  @ApiProperty({ description: 'The site buys an item only from suppliers that have it set up there' })
  sourcingRulesRequired: boolean;

  @ApiProperty({
    description: 'A sent purchase order sets up the supplier items it orders at the site, with its price',
  })
  updateSupplierItemsFromOrders: boolean;

  @ApiPropertyOptional({
    description: 'Where receipts wait while quality check holds them',
    type: String,
    nullable: true,
  })
  quarantineLocationId: string | null;

  @ApiPropertyOptional({ description: 'Quarantine location name', type: String, nullable: true })
  quarantineLocationName: string | null;
}

export class PurchaseSettingsRowResponseDto extends PurchaseSettingsResponseDto {
  @ApiProperty()
  siteName: string;

  @ApiProperty()
  siteCode: string;
}
