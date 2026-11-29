import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class AddPurchasingOrganizationSiteInternalDto {
  @ApiProperty({ description: 'Site ID (any legal entity of the organization)', example: 'uuid-here' })
  @IsUUID('7')
  siteId: string;

  @ApiPropertyOptional({
    description:
      "Make this the site's standard purchasing organization; a site without a standard one gets it regardless",
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isStandard?: boolean;
}
