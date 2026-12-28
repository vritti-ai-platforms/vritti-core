import { Field, InputType } from '@nestjs/graphql';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Mirrors create-/update-uom-measure.dto.ts: a measure of the organization's own has only a name.
@InputType()
export class UomMeasureInput {
  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;
}
