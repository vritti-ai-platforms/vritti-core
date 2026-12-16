import { Field, ID, InputType, ObjectType } from '@nestjs/graphql';
import { ADDRESS_MAX_LENGTHS, type Address } from '@vritti/api-sdk/address';
import { IsBoolean, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

// A party's address: the parts of the address standard (see @vritti/api-sdk/address), flat
@ObjectType()
export class PartyAddress implements Address {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  countryCode: string;

  @Field(() => String)
  line1: string;

  @Field(() => String, { nullable: true })
  line2?: string;

  @Field(() => String, { nullable: true })
  dependentLocality?: string;

  @Field(() => String, { nullable: true })
  city?: string;

  @Field(() => String, { nullable: true, description: "The region as the country's list stores it" })
  region?: string;

  @Field(() => String, { nullable: true })
  postalCode?: string;

  // Where orders go unless told otherwise — core's primary SHIPPING function, read as a flag
  @Field(() => Boolean)
  isDefault: boolean;
}

// An address as the shopper types it; checked against its country when saved
@InputType()
export class PartyAddressInput implements Address {
  @Field(() => String)
  @IsString()
  @Length(2, 2)
  countryCode: string;

  @Field(() => String)
  @IsString()
  @MaxLength(ADDRESS_MAX_LENGTHS.line1)
  line1: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_MAX_LENGTHS.line2)
  line2?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_MAX_LENGTHS.dependentLocality)
  dependentLocality?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_MAX_LENGTHS.city)
  city?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_MAX_LENGTHS.region)
  region?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_MAX_LENGTHS.postalCode)
  postalCode?: string;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

@InputType()
export class UpdatePartyAddressInput extends PartyAddressInput {
  @Field(() => ID)
  @IsUUID('7')
  id: string;
}

@InputType()
export class PartyAddressRefInput {
  @Field(() => ID)
  @IsUUID('7')
  id: string;
}
