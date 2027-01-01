import { Field, ObjectType } from '@nestjs/graphql';
import { Uom } from './uom.type';
import { UomMeasure } from './uom-measure.type';

// What a change to a unit reached, as it is now, so the app shows it without asking again
@ObjectType()
export class UomChange {
  // Switched off when a listed unit is removed; null when it was the organization's own, which is gone
  @Field(() => Uom, { nullable: true })
  unit: Uom | null;

  // The unit it is sized in, which adding it may have added too: gram brings kilogram
  @Field(() => Uom, { nullable: true })
  baseUnit: Uom | null;

  // Null for a packing unit
  @Field(() => UomMeasure, { nullable: true })
  measure: UomMeasure | null;
}
