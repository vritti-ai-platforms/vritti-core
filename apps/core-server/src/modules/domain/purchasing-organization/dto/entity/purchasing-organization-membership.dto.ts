import { ApiProperty } from '@nestjs/swagger';
import type { PurchasingOrganizationSite } from '@/db/schema';

export class PurchasingOrganizationMembershipDto {
  @ApiProperty({ example: 'uuid-here' })
  purchasingOrganizationId: string;

  @ApiProperty({ example: 'uuid-here' })
  siteId: string;

  @ApiProperty({ example: true, description: "Whether this is the site's standard purchasing organization" })
  isStandard: boolean;

  // Creates a DTO from a purchasing organization site row
  static from(row: PurchasingOrganizationSite): PurchasingOrganizationMembershipDto {
    const dto = new PurchasingOrganizationMembershipDto();
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.siteId = row.siteId;
    dto.isStandard = row.isStandard;
    return dto;
  }
}
