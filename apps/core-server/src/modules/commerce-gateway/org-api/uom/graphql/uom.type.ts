import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UomOwnTwin {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  symbol: string;

  @Field(() => Boolean)
  sameSize: boolean;
}

// Mirrors UomResponseDto — a unit the organization has, or one of the standard list it can turn on. Its sizes go past
// what a GraphQL Int holds.
@ObjectType()
export class Uom {
  @Field(() => ID, { nullable: true })
  id: string | null;

  @Field(() => String, { nullable: true })
  unCode: string | null;

  @Field(() => ID, { nullable: true })
  measureId: string | null;

  @Field(() => String)
  name: string;

  @Field(() => String)
  symbol: string;

  @Field(() => Boolean)
  isStandard: boolean;

  @Field(() => Boolean)
  isOn: boolean;

  @Field(() => Boolean)
  isMain: boolean;

  @Field(() => ID, { nullable: true })
  baseUnitId: string | null;

  @Field(() => String, { nullable: true })
  baseSymbol: string | null;

  @Field(() => Float)
  baseUomQty: number;

  @Field(() => Float)
  uomQty: number;

  @Field(() => Float, { nullable: true })
  baseOffset: number | null;

  @Field(() => Int)
  decimals: number;

  @Field(() => Boolean)
  isUsed: boolean;

  @Field(() => UomOwnTwin, { nullable: true })
  ownTwin: UomOwnTwin | null;
}
