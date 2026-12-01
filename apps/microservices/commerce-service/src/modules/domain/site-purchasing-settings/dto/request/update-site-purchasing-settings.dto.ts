import { IsBoolean, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class UpdateSitePurchasingSettingsDto {
  @IsUUID('7')
  siteId: string;

  // Buying an item from a supplier needs the supplier's item set up at the site
  @IsOptional()
  @IsBoolean()
  supplierItemsRequired?: boolean;

  // A sent purchase order sets up the supplier items it orders at the site, with the price it paid
  @IsOptional()
  @IsBoolean()
  updateSupplierItemsFromOrders?: boolean;

  // Where receipts of suppliers with quality check on wait until released; null clears it
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsUUID('7')
  quarantineLocationId?: string | null;
}
