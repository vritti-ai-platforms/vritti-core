import type { PropertyType } from '@commerce/properties/constants/property-type.constants';
import { Field, InputType, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { ArrayNotEmpty, IsArray, IsBoolean, IsDateString, IsNumberString, IsOptional, IsString } from 'class-validator';
import { CatalogListing, PropertyTypeEnum, PropertyUnit, PropertyValue } from './catalog-listing.type';

export enum ListingSort {
  FEATURED = 'FEATURED',
  PRICE_ASC = 'PRICE_ASC',
  PRICE_DESC = 'PRICE_DESC',
  NEWEST = 'NEWEST',
}
registerEnumType(ListingSort, { name: 'ListingSort' });

@InputType({
  description:
    'What a shopper picked for one property: some of its values, a number range in the unit the filter states, ' +
    'a date range, or yes or no. Entries for different properties narrow each other.',
})
export class FilterInput {
  @Field(() => String, { description: 'The property code' })
  @IsString()
  code: string;

  @Field(() => [String], { nullable: true, description: 'Value keys; a listing showing any of them passes' })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  values?: string[];

  @Field(() => String, { nullable: true, description: "NUMBER: the smallest size, in the filter's unit" })
  @IsOptional()
  @IsNumberString()
  min?: string;

  @Field(() => String, { nullable: true, description: "NUMBER: the largest size, in the filter's unit" })
  @IsOptional()
  @IsNumberString()
  max?: string;

  @Field(() => String, { nullable: true, description: 'DATE: the earliest date, YYYY-MM-DD' })
  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @Field(() => String, { nullable: true, description: 'DATE: the latest date, YYYY-MM-DD' })
  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;

  @Field(() => Boolean, { nullable: true, description: 'BOOLEAN: yes or no' })
  @IsOptional()
  @IsBoolean()
  is?: boolean;
}

@ObjectType()
export class ListingFilterValue {
  @Field(() => String, { description: 'What FilterInput.values names this value by' })
  key: string;

  @Field(() => String)
  label: string;

  @Field(() => Int, { description: 'Listings showing this value. Zero renders disabled rather than hidden.' })
  count: number;
}

@ObjectType({ description: 'One property the listings can be filtered by, with the control its type calls for' })
export class ListingFilter {
  @Field(() => String)
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => PropertyTypeEnum, {
    description: 'VALUE_LIST: pick values. NUMBER: a range or values. BOOLEAN: yes or no. DATE: a date range.',
  })
  type: PropertyType;

  @Field(() => Boolean, { description: 'Whether products come in several values of it; these filters come first' })
  isVariant: boolean;

  @Field(() => Int)
  sortOrder: number;

  @Field(() => PropertyUnit, {
    nullable: true,
    description: 'NUMBER in a unit group: the unit min, max and a range sent back are in',
  })
  unit: PropertyUnit | null;

  @Field(() => String, { nullable: true, description: 'NUMBER or DATE: the smallest or earliest value on sale' })
  min: string | null;

  @Field(() => String, { nullable: true, description: 'NUMBER or DATE: the largest or latest value on sale' })
  max: string | null;

  @Field(() => [ListingFilterValue])
  values: ListingFilterValue[];
}

@ObjectType()
export class CatalogListings {
  @Field(() => [CatalogListing])
  items: CatalogListing[];

  @Field(() => Int, { description: 'Matching listings across every page' })
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  perPage: number;

  // Resolved as a field rather than returned with the page: a caller that only wants prices never pays for the filter
  // aggregates.
  @Field(() => [ListingFilter])
  filters: ListingFilter[];

  // Not exposed — the channel the lazy `filters` resolver reads the rail for
  channelId: string;
}

@ObjectType()
export class VariantOptionValue {
  @Field(() => PropertyValue)
  value: PropertyValue;

  @Field(() => Boolean)
  selected: boolean;

  @Field(() => String, {
    nullable: true,
    description:
      'The sibling that has this value while holding every other option where it is. Null when that ' +
      'combination is not sold here — render it disabled rather than hiding it, or the range looks ' +
      'smaller than it is.',
  })
  variantCode: string | null;
}

@ObjectType({ description: 'One property a product comes in several values of, e.g. Pack Size' })
export class VariantOption {
  @Field(() => String, { description: 'The property code, e.g. pack-size' })
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => PropertyTypeEnum)
  type: PropertyType;

  @Field(() => Int)
  sortOrder: number;

  @Field(() => [VariantOptionValue])
  values: VariantOptionValue[];
}

@ObjectType()
export class CatalogListingDetail {
  @Field(() => CatalogListing)
  listing: CatalogListing;

  @Field(() => [VariantOption], {
    description: 'Only options and values an available sibling has — never one the shop cannot fulfil',
  })
  variantOptions: VariantOption[];
}

export interface ListingQuery {
  filters?: FilterInput[];
  page?: number;
  perPage?: number;
  sort?: ListingSort;
}
