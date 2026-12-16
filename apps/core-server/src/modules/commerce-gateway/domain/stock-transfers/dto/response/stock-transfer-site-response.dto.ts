import { ApiProperty } from '@nestjs/swagger';

export class StockTransferSiteResponseDto {
  @ApiProperty({ description: 'Site ID' })
  id: string;

  @ApiProperty({ description: 'Site name', example: 'Kukatpally Warehouse' })
  name: string;

  @ApiProperty({ description: 'Site code', example: 'kkp-wh' })
  code: string;
}

export class StockTransferPartySiteResponseDto extends StockTransferSiteResponseDto {
  @ApiProperty({
    description:
      "The site's tax registration number as the transfer took it when requested; null before that or when it has none",
    type: String,
    nullable: true,
    example: '36AAZFP5239K1ZD',
  })
  registrationNumber: string | null;
}

export class StockTransferSupplierResponseDto {
  @ApiProperty({ description: 'Internal supplier ID' })
  id: string;

  @ApiProperty({ description: 'Supplier name', example: 'Kukatpally Warehouse' })
  name: string;
}

export class StockTransferPurchasingOrganizationResponseDto {
  @ApiProperty({ description: 'Purchasing organization ID' })
  id: string;

  @ApiProperty({ description: 'Purchasing organization name', example: 'Central Purchasing' })
  name: string;

  @ApiProperty({ description: 'Purchasing organization code', example: 'central' })
  code: string;
}
