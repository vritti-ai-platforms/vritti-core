import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CartResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() salesOrganizationId: string;
  @ApiProperty() distributionChannelId: string;
  @ApiProperty() distributionChannelName: string;
  @ApiProperty() legalEntityId: string;
  @ApiPropertyOptional({ nullable: true, description: 'The store the customer chose to buy from' })
  selectedSiteId: string | null;
  @ApiPropertyOptional({ nullable: true }) selectedSiteName: string | null;
  @ApiProperty() partyId: string;
  @ApiProperty() partyName: string;
  @ApiPropertyOptional({ nullable: true, description: 'Set while a payment is in progress' })
  checkoutStartedAt: string | null;
  @ApiProperty() itemCount: number;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}

export class CartCreateResponseDto {
  @ApiProperty() id: string;
}
