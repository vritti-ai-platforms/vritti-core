import { IsBoolean, IsDateString, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class UpdateSupplierSiteItemDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsBoolean()
  isPreferred?: boolean;

  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validTo?: string | null;
}
