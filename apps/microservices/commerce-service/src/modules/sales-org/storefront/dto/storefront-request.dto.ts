import { ListingFilterSelectionDto, ListingQueryDto } from '@domain/catalogs/dto/request/listing-query.dto';
import { IsCode } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID, ValidateNested } from 'class-validator';

// What every storefront read names: the channel sold through, and who is looking when that is known
export class StorefrontScopeDto {
  @IsUUID('7')
  distributionChannelId: string;

  @IsOptional()
  @IsUUID('7')
  partyId?: string;

  // The store the shopper buys from, when the shop works that way
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}

export class StorefrontListingsDto extends StorefrontScopeDto {
  @ValidateNested()
  @Type(() => ListingQueryDto)
  query: ListingQueryDto;
}

export class StorefrontListingByCodeDto extends StorefrontScopeDto {
  @IsCode()
  code: string;
}

export class StorefrontListingsByCodesDto extends StorefrontScopeDto {
  @IsArray()
  @ArrayMaxSize(500)
  @IsCode({}, { each: true })
  codes: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ListingFilterSelectionDto)
  filters?: ListingFilterSelectionDto[];
}
