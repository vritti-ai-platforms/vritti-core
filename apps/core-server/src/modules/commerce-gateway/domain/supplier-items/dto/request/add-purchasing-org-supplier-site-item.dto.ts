import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class AddPurchasingOrgSupplierSiteItemDto {
  @ApiProperty({ description: 'Site of the purchasing organization whose source list the item joins' })
  @IsUUID('7')
  @IsNotEmpty()
  siteId: string;

  @ApiPropertyOptional({
    description: 'Whether this is the preferred (fixed) source for the item at the site',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isPreferred?: boolean;

  @ApiPropertyOptional({
    description: 'Whether buying the item from this supplier at the site is blocked',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean;

  @ApiPropertyOptional({ description: 'First day the source is valid (ISO date); open when omitted', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ApiPropertyOptional({ description: 'Last day the source is valid (ISO date); open when omitted', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
