import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PriceListMemberResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() catalogId: string;
  @ApiProperty() priceListId: string;
  @ApiProperty() priceListName: string;
  @ApiPropertyOptional({ nullable: true }) partyId: string | null;
  @ApiPropertyOptional({ nullable: true }) partyName: string | null;
  @ApiPropertyOptional({ nullable: true }) siteId: string | null;
  @ApiPropertyOptional({ nullable: true }) siteName: string | null;
}
