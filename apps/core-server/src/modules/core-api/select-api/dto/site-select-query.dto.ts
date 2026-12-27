import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsArray, IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SiteType, SiteTypeValues } from '@/db/schema';

export const SiteSelectModeValues = {
  WORKSPACE: 'workspace',
  ORGANIZATION: 'organization',
} as const;

export class SiteSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SiteSelectModeValues.WORKSPACE] })
  @Equals(SiteSelectModeValues.WORKSPACE)
  mode: typeof SiteSelectModeValues.WORKSPACE;

  @ApiPropertyOptional({
    type: [String],
    description: 'Only these sites (comma-separated or repeated); every site of the workspace when omitted',
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  ids?: string[];

  @ApiPropertyOptional({
    description: 'Lists only the sites that do not carry this inventory item yet, the ones it can be added to',
  })
  @IsOptional()
  @IsUUID('7')
  notCarrying?: string;

  @ApiPropertyOptional({
    description: "In a purchasing organization, only its sites of another legal entity than this site's",
  })
  @IsOptional()
  @IsUUID('7')
  ofOtherCompanyThan?: string;
}

export class OrganizationSiteSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SiteSelectModeValues.ORGANIZATION] })
  @Equals(SiteSelectModeValues.ORGANIZATION)
  mode: typeof SiteSelectModeValues.ORGANIZATION;

  @ApiPropertyOptional({
    description:
      'When true, leaves out the sites that already are internal suppliers — the ones that can still become one',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  notInternalSupplier?: boolean;

  @ApiPropertyOptional({ description: "Only this legal entity's sites" })
  @IsOptional()
  @IsUUID('7')
  legalEntityId?: string;
  @ApiPropertyOptional({
    type: [String],
    enum: Object.values(SiteTypeValues),
    description: 'Only sites of these types (comma-separated or repeated); every type when omitted',
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsIn(Object.values(SiteTypeValues), { each: true })
  types?: SiteType[];
}

export const SITE_SELECT_MODES = {
  [SiteSelectModeValues.WORKSPACE]: SiteSelectQueryDto,
  [SiteSelectModeValues.ORGANIZATION]: OrganizationSiteSelectQueryDto,
} as const;
