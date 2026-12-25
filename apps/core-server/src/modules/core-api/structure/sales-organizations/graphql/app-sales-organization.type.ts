import { Field, Int, ObjectType } from '@nestjs/graphql';

// A channel a sales organization sells through, with the sites that deliver its orders.
@ObjectType()
export class AppSalesChannel {
  @Field(() => String)
  id: string;

  @Field(() => String)
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => [String], { description: 'The sites that deliver what this channel sells' })
  deliveringSiteIds: string[];
}

// A sales organization a storefront may sell for.
@ObjectType()
export class AppSalesOrganization {
  @Field(() => String)
  id: string;

  @Field(() => String)
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => String, { description: 'The legal entity that sells through it' })
  legalEntityId: string;

  @Field(() => Int)
  sortOrder: number;

  @Field(() => [AppSalesChannel])
  channels: AppSalesChannel[];
}
