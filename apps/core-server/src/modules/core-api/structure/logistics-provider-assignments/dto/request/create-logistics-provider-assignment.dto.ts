import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateLogisticsProviderAssignmentDto {
  @ApiPropertyOptional({
    description: 'The legal entity the row is for; leave out with siteId for the organization',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID()
  legalEntityId?: string;

  @ApiPropertyOptional({ description: 'The site the row is for; not sent together with legalEntityId' })
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @ApiProperty({ description: 'Logistics provider code', example: 'shadowfax' })
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  providerCode: string;

  @ApiPropertyOptional({ description: 'The account to ship with; required unless isEnabled is false' })
  @IsOptional()
  @IsUUID()
  logisticsProviderAccountId?: string | null;

  @ApiPropertyOptional({ description: 'False switches the provider off at this level and below', default: true })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}
