import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsOptional, ValidateIf } from 'class-validator';

export class UpdateSupplierSiteItemDto {
  @ApiPropertyOptional({ description: 'Whether this is the preferred (fixed) source for the item at the site' })
  @IsOptional()
  @IsBoolean()
  isPreferred?: boolean;

  @ApiPropertyOptional({ description: 'Whether buying the item from this supplier at the site is blocked' })
  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean;

  @ApiPropertyOptional({ description: 'First day the source is valid (ISO date); null opens it', nullable: true })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ApiPropertyOptional({ description: 'Last day the source is valid (ISO date); null opens it', nullable: true })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validTo?: string | null;
}
