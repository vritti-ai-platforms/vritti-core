import { ApiProperty } from '@nestjs/swagger';
import type { PurchasingOrganizationSiteDetail } from '../../repositories/purchasing-organization-site.repository';

export class PurchasingOrganizationSiteDto {
  @ApiProperty({ example: 'uuid-here' })
  siteId: string;

  @ApiProperty({ example: 'Kompally Warehouse' })
  siteName: string;

  @ApiProperty({ example: 'kompally-wh' })
  siteCode: string;

  @ApiProperty({ example: 'uuid-here' })
  legalEntityId: string;

  @ApiProperty({ example: 'PVS Pharma Pvt Ltd' })
  legalEntityName: string;

  @ApiProperty({ example: true, description: "Whether this is the site's standard purchasing organization" })
  isStandard: boolean;

  // Creates a DTO from a purchasing organization site row with its site and legal entity names
  static from(row: PurchasingOrganizationSiteDetail): PurchasingOrganizationSiteDto {
    const dto = new PurchasingOrganizationSiteDto();
    dto.siteId = row.siteId;
    dto.siteName = row.siteName;
    dto.siteCode = row.siteCode;
    dto.legalEntityId = row.legalEntityId;
    dto.legalEntityName = row.legalEntityName;
    dto.isStandard = row.isStandard;
    return dto;
  }
}
