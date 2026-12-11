import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class UpdatePurchaseSettingsDto {
  @ApiPropertyOptional({
    description: "Buy an item only from suppliers that have it set up at the site (SAP's sourcing rules requirement)",
  })
  @IsOptional()
  @IsBoolean()
  sourcingRulesRequired?: boolean;

  @ApiPropertyOptional({
    description: 'A sent purchase order sets up the supplier items it orders at the site, with the price it paid',
  })
  @IsOptional()
  @IsBoolean()
  updateSupplierItemsFromOrders?: boolean;

  @ApiPropertyOptional({
    description: 'Storage location receipts of suppliers with quality check wait in until released; null clears it',
    type: String,
    nullable: true,
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsUUID('7')
  quarantineLocationId?: string | null;
}
