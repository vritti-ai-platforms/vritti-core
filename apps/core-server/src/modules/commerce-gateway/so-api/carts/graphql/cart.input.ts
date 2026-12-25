import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class CartScopeInput {
  // The channel the storefront sells through; with the sales organization it names the cart and its catalog
  @Field(() => ID)
  @IsUUID('7')
  channelId: string;
}

@InputType()
export class AddCartItemInput extends CartScopeInput {
  // The product by its code, not the listing — which listing offers it is resolved server-side
  @Field(() => String)
  @IsCode()
  code: string;

  @Field(() => Int, { defaultValue: 1 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

@InputType()
export class UpdateCartItemInput extends CartScopeInput {
  @Field(() => String)
  @IsCode()
  code: string;

  // An exact quantity, not a delta. Removing is its own mutation
  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

@InputType()
export class CartItemRefInput extends CartScopeInput {
  @Field(() => String)
  @IsCode()
  code: string;
}

@InputType()
export class SelectCartStoreInput extends CartScopeInput {
  // The store the shopper buys from; left out to let each line ship from its own delivering site
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}
