import { Field, ID, InputType } from '@nestjs/graphql';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID, Matches } from 'class-validator';

@InputType()
export class DeliveryChecksInput {
  @Field(() => String, { description: 'The six-digit pincode to deliver to.' })
  @Matches(/^\d{6}$/, { message: 'pincode must be six digits' })
  pincode: string;

  @Field(() => [ID], { description: 'The stores to check, at most 20.' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  siteIds: string[];
}
