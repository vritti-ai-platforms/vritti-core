import { Field, ID, InputType } from '@nestjs/graphql';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

@InputType()
export class DeliveryChecksInput {
  @Field(() => String, { description: 'The postal code to deliver to.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  postalCode: string;

  @Field(() => [ID], { description: 'The stores to check, at most 20.' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  siteIds: string[];
}
