import { ApiProperty } from '@nestjs/swagger';

export class CatalogResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() salesOrganizationId: string;
  @ApiProperty() distributionChannelId: string;
  @ApiProperty({ description: 'The name of the channel this catalog sells through' }) distributionChannelName: string;
  @ApiProperty() name: string;
  @ApiProperty({ example: 'INR' }) currencyCode: string;
  @ApiProperty() pricingSchemeId: string;
  @ApiProperty() pricingSchemeName: string;
  @ApiProperty() taxInclusive: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty() listingCount: number;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
