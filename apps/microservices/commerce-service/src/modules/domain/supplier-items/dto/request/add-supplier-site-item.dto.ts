import { IsBoolean, IsDateString, IsOptional, IsUUID } from 'class-validator';

export class AddSupplierSiteItemDto {
  @IsUUID('7')
  supplierItemId: string;

  @IsUUID('7')
  siteId: string;

  @IsOptional()
  @IsBoolean()
  isPreferred?: boolean;

  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean;

  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
