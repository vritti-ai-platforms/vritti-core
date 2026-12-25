import { IsOptional, IsUUID } from 'class-validator';

export class AddPriceListMemberDto {
  @IsUUID('7')
  catalogId: string;

  @IsUUID('7')
  priceListId: string;

  @IsOptional()
  @IsUUID('7')
  partyId?: string;

  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}
