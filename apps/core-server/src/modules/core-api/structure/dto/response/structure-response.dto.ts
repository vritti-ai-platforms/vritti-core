import { TaxRegistrationResponseDto } from '@commerce/tax-registrations/dto/response/tax-registration-response.dto';
import { LegalEntityDto } from '@domain/legal-entity/dto/entity/legal-entity.dto';
import { PurchasingOrganizationDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization.dto';
import { PurchasingOrganizationMembershipDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization-membership.dto';
import { SiteDto } from '@domain/site/dto/entity/site.dto';
import { SiteGroupDto } from '@domain/site-group/dto/entity/site-group.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StructureOrganizationDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'Acme Corp' })
  name: string;

  @ApiProperty({ example: 'acme-corp' })
  code: string;
}

export class StructureLegalEntityDto extends LegalEntityDto {
  @ApiPropertyOptional({
    description: "Registered legal name, kept on the legal entity's commerce party",
    example: 'Acme Pharma Private Limited',
    nullable: true,
  })
  legalName: string | null;
}

export class StructureResponseDto {
  @ApiProperty({ type: StructureOrganizationDto })
  organization: StructureOrganizationDto;

  @ApiProperty({ type: [StructureLegalEntityDto] })
  legalEntities: StructureLegalEntityDto[];

  @ApiProperty({ type: [TaxRegistrationResponseDto] })
  taxRegistrations: TaxRegistrationResponseDto[];

  @ApiProperty({ type: [SiteGroupDto] })
  siteGroups: SiteGroupDto[];

  @ApiProperty({ type: [PurchasingOrganizationDto] })
  purchasingOrganizations: PurchasingOrganizationDto[];

  @ApiProperty({
    type: [PurchasingOrganizationMembershipDto],
    description: 'Which sites each purchasing organization buys for',
  })
  purchasingOrganizationSites: PurchasingOrganizationMembershipDto[];

  @ApiProperty({ type: [SiteDto] })
  sites: SiteDto[];

  // Creates an aggregate DTO from the organization and its structure lists
  static from(
    organization: { id: string; name: string; subdomain: string },
    legalEntities: StructureLegalEntityDto[],
    taxRegistrations: TaxRegistrationResponseDto[],
    siteGroups: SiteGroupDto[],
    purchasingOrganizations: PurchasingOrganizationDto[],
    purchasingOrganizationSites: PurchasingOrganizationMembershipDto[],
    sites: SiteDto[],
  ): StructureResponseDto {
    const dto = new StructureResponseDto();
    dto.organization = { id: organization.id, name: organization.name, code: organization.subdomain };
    dto.legalEntities = legalEntities;
    dto.taxRegistrations = taxRegistrations;
    dto.siteGroups = siteGroups;
    dto.purchasingOrganizations = purchasingOrganizations;
    dto.purchasingOrganizationSites = purchasingOrganizationSites;
    dto.sites = sites;
    return dto;
  }
}
