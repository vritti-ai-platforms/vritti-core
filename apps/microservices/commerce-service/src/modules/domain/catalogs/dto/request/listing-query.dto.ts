import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const ListingSortValues = {
  FEATURED: 'FEATURED',
  PRICE_ASC: 'PRICE_ASC',
  PRICE_DESC: 'PRICE_DESC',
  NEWEST: 'NEWEST',
} as const;
export type ListingSort = (typeof ListingSortValues)[keyof typeof ListingSortValues];

export const LISTINGS_PER_PAGE = 12;
export const LISTINGS_PER_PAGE_MAX = 60;

// What a shopper picked for one property: some of its values, a number range in the filter's unit, or a date range
export class ListingFilterSelectionDto {
  @IsString()
  code: string;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  values?: string[];

  @IsOptional()
  @IsNumberString()
  min?: string;

  @IsOptional()
  @IsNumberString()
  max?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;
}

export class ListingQueryDto {
  // One entry per property the shopper filtered by
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ListingFilterSelectionDto)
  filters?: ListingFilterSelectionDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(LISTINGS_PER_PAGE_MAX)
  perPage?: number;

  @IsOptional()
  @IsEnum(ListingSortValues)
  sort?: ListingSort;
}
