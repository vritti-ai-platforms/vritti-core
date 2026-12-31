import { Field, InputType, OmitType } from '@nestjs/graphql';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsDefined, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { CreateUomInput } from './uom-mutation.input';

// Mirrors update-uom-measure.dto.ts: only an own measure's name can change.
@InputType()
export class UomMeasureInput {
  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;
}

@InputType()
export class MainUomInput extends OmitType(CreateUomInput, [
  'measure',
  'baseUnitId',
  'baseUomQty',
  'uomQty',
] as const) {}

// Mirrors create-uom-measure.dto.ts: an own measure is added with its main unit
@InputType()
export class CreateUomMeasureInput extends UomMeasureInput {
  @Field(() => MainUomInput)
  @IsDefined()
  @ValidateNested()
  @Type(() => MainUomInput)
  mainUnit: MainUomInput;
}
