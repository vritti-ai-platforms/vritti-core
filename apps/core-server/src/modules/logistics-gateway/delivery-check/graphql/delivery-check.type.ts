import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';

export enum DeliveryStatus {
  DELIVERABLE = 'DELIVERABLE',
  NOT_DELIVERABLE = 'NOT_DELIVERABLE',
  UNKNOWN = 'UNKNOWN',
}

registerEnumType(DeliveryStatus, {
  name: 'DeliveryStatus',
  description:
    'DELIVERABLE: a courier of the store delivers there. NOT_DELIVERABLE: none does. UNKNOWN: the couriers could not be asked; never blocks a shopper.',
});

@ObjectType()
export class DeliveryCheck {
  @Field(() => ID)
  siteId: string;

  @Field(() => String)
  postalCode: string;

  @Field(() => DeliveryStatus)
  status: DeliveryStatus;

  @Field(() => Boolean, { description: 'Whether a courier of the store takes cash on delivery there.' })
  codAvailable: boolean;
}
