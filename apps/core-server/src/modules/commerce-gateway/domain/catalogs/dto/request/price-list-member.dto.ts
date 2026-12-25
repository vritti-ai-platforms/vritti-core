import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class AddPriceListMemberDto {
  @ApiProperty()
  @IsUUID('7')
  priceListId: string;

  @ApiPropertyOptional({ description: 'The customer to put in the price list; exactly one of partyId and siteId' })
  @IsOptional()
  @IsUUID('7')
  partyId?: string;

  @ApiPropertyOptional({ description: 'The delivering site to put in the price list' })
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}
