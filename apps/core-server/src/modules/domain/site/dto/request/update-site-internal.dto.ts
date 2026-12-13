import { ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
} from 'class-validator';
import { SiteTypeValues } from '@/db/schema';

export class UpdateSiteInternalDto {
  @ApiPropertyOptional({ example: 'Mysore Outlet' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: 'mysore' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    enum: ['OUTLET', 'WAREHOUSE', 'PRODUCTION'],
  })
  @IsOptional()
  @IsEnum(SiteTypeValues)
  type?: string;

  @ApiPropertyOptional({
    description: 'Site group ID; null detaches the site from its group',
    example: 'uuid-here',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((o) => o.groupId !== null)
  @IsUUID('7')
  groupId?: string | null;

  @ApiPropertyOptional({ description: 'Site description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  timezone?: string;

  @ApiPropertyOptional({ description: 'Owning legal entity ID — can change but never clear', example: 'uuid-here' })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('7')
  legalEntityId?: string;

  @ApiPropertyOptional({
    description: "Tax registration ID (must belong to the site's legal entity)",
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID('7')
  registrationId?: string;

  @ApiPropertyOptional({ example: { city: 'Mysore' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Whether the site takes cash on delivery orders', example: true })
  @IsOptional()
  @IsBoolean()
  codEnabled?: boolean;

  @ApiPropertyOptional({
    description:
      "The largest order the site takes cash on delivery for, in its legal entity's currency; null clears the limit",
    type: CurrencyAmountDto,
    example: { currency: 'INR', value: '5000.00' },
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  codMaxAmount?: CurrencyAmountDto | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Sort order in the org-structure graph (lower sorts first)', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
