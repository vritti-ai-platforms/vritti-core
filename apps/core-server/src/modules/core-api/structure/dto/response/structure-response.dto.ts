import { TaxRegistrationResponseDto } from '@commerce/tax-registrations/dto/response/tax-registration-response.dto';
import { LegalEntityDto } from '@domain/legal-entity/dto/entity/legal-entity.dto';
import { DistributionChannelDto } from '@domain/organization/dto/entity/distribution-channel.dto';
import { DivisionDto } from '@domain/organization/dto/entity/division.dto';
import { PurchasingOrganizationDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization.dto';
import { PurchasingOrganizationMembershipDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization-membership.dto';
import { SalesAreaDto } from '@domain/sales-organization/dto/entity/sales-area.dto';
import { SalesOrganizationDto } from '@domain/sales-organization/dto/entity/sales-organization.dto';
import { SiteDto } from '@domain/site/dto/entity/site.dto';
import { ApiProperty } from '@nestjs/swagger';

export class StructureOrganizationDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'Acme Corp' })
  name: string;

  @ApiProperty({ example: 'acme-corp' })
  code: string;
}

export class StructureLegalEntityDto extends LegalEntityDto {
  @ApiProperty({ description: "Trade name, kept on the legal entity's commerce party", example: 'Acme Pharma' })
  tradeName: string;
}

export class StructureDeliveringSiteDto {
  @ApiProperty({ example: 'uuid-here' })
  salesOrganizationId: string;

  @ApiProperty({ example: 'uuid-here' })
  distributionChannelId: string;

  @ApiProperty({ example: 'uuid-here' })
  siteId: string;
}

export class StructureSalesOrganizationChannelDto {
  @ApiProperty({ example: 'uuid-here' })
  salesOrganizationId: string;

  @ApiProperty({ example: 'uuid-here' })
  distributionChannelId: string;
}

export class StructureSalesOrganizationDivisionDto {
  @ApiProperty({ example: 'uuid-here' })
  salesOrganizationId: string;

  @ApiProperty({ example: 'uuid-here' })
  divisionId: string;
}

export class StructureResponseDto {
  @ApiProperty({ type: StructureOrganizationDto })
  organization: StructureOrganizationDto;

  @ApiProperty({ type: [StructureLegalEntityDto] })
  legalEntities: StructureLegalEntityDto[];

  @ApiProperty({ type: [TaxRegistrationResponseDto] })
  taxRegistrations: TaxRegistrationResponseDto[];

  @ApiProperty({ type: [PurchasingOrganizationDto] })
  purchasingOrganizations: PurchasingOrganizationDto[];

  @ApiProperty({
    type: [PurchasingOrganizationMembershipDto],
    description: 'Which sites each purchasing organization buys for',
  })
  purchasingOrganizationSites: PurchasingOrganizationMembershipDto[];

  @ApiProperty({ type: [SalesOrganizationDto] })
  salesOrganizations: SalesOrganizationDto[];

  @ApiProperty({ type: [SalesAreaDto] })
  salesAreas: SalesAreaDto[];

  @ApiProperty({
    type: [StructureDeliveringSiteDto],
    description: "Which sites may ship for each sales organization's channels",
  })
  deliveringSites: StructureDeliveringSiteDto[];

  @ApiProperty({ type: [DistributionChannelDto] })
  distributionChannels: DistributionChannelDto[];

  @ApiProperty({
    type: [StructureSalesOrganizationChannelDto],
    description: 'Which channels each sales organization sells through',
  })
  salesOrganizationChannels: StructureSalesOrganizationChannelDto[];

  @ApiProperty({ type: [DivisionDto] })
  divisions: DivisionDto[];

  @ApiProperty({
    type: [StructureSalesOrganizationDivisionDto],
    description: 'Which divisions each sales organization sells',
  })
  salesOrganizationDivisions: StructureSalesOrganizationDivisionDto[];

  @ApiProperty({ type: [SiteDto] })
  sites: SiteDto[];

  // Creates an aggregate DTO from the organization and its structure lists
  static from(
    organization: { id: string; name: string; subdomain: string },
    legalEntities: StructureLegalEntityDto[],
    taxRegistrations: TaxRegistrationResponseDto[],
    purchasingOrganizations: PurchasingOrganizationDto[],
    purchasingOrganizationSites: PurchasingOrganizationMembershipDto[],
    sales: {
      salesOrganizations: SalesOrganizationDto[];
      salesAreas: SalesAreaDto[];
      deliveringSites: StructureDeliveringSiteDto[];
      distributionChannels: DistributionChannelDto[];
      salesOrganizationChannels: StructureSalesOrganizationChannelDto[];
      divisions: DivisionDto[];
      salesOrganizationDivisions: StructureSalesOrganizationDivisionDto[];
    },
    sites: SiteDto[],
  ): StructureResponseDto {
    const dto = new StructureResponseDto();
    dto.organization = { id: organization.id, name: organization.name, code: organization.subdomain };
    dto.legalEntities = legalEntities;
    dto.taxRegistrations = taxRegistrations;
    dto.purchasingOrganizations = purchasingOrganizations;
    dto.purchasingOrganizationSites = purchasingOrganizationSites;
    dto.salesOrganizations = sales.salesOrganizations;
    dto.salesAreas = sales.salesAreas;
    dto.deliveringSites = sales.deliveringSites;
    dto.distributionChannels = sales.distributionChannels;
    dto.salesOrganizationChannels = sales.salesOrganizationChannels;
    dto.divisions = sales.divisions;
    dto.salesOrganizationDivisions = sales.salesOrganizationDivisions;
    dto.sites = sites;
    return dto;
  }
}
