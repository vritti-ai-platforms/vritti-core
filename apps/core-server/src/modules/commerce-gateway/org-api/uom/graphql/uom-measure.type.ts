import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

// Mirrors UomMeasureResponseDto — the measures the mobile units screen lists.
@ObjectType()
export class UomMeasure {
  @Field(() => ID)
  key: string;

  @Field(() => ID, { nullable: true })
  id: string | null;

  @Field(() => String, { nullable: true })
  standardCode: string | null;

  @Field(() => String)
  name: string;

  @Field(() => String, { nullable: true })
  mainUnitSymbol: string | null;

  @Field(() => Int)
  unitsOn: number;

  @Field(() => Boolean)
  canDelete: boolean;
}
