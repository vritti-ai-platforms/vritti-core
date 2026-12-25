import { Field, ID, InputType } from '@nestjs/graphql';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsUUID } from 'class-validator';

@InputType()
export class WishlistQueryInput {
  // The channel the storefront sells through, which names the catalog each row is priced from
  @Field(() => ID)
  @IsUUID('7')
  channelId: string;
}

@InputType()
export class WishlistRefInput extends WishlistQueryInput {
  // The product by its code, not the listing — which listing offers it is resolved server-side
  @Field(() => String)
  @IsCode()
  code: string;
}
