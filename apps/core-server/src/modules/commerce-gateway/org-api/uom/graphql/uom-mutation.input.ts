import { Field, ID, InputType, Int, OmitType, PartialType } from '@nestjs/graphql';
import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
} from 'class-validator';
import { MAX_UOM_QTY } from '../../../domain/uom/dto/request/max-uom-qty';

// Mirror create-/update-uom.dto.ts so the resolver forwards an input straight to gateway.create/update. baseUnitId
// null/omitted → this is a BASE unit; set → DERIVED with the uomQty:baseUomQty ratio.
@InputType()
export class CreateUomInput {
  @Field(() => ID)
  @IsUUID('7')
  dimensionId: string;

  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @Field(() => Boolean)
  @IsBoolean()
  allowDecimal: boolean;
}

// All fields optional for a partial update except a unit's dimension and base, which stay as created.
@InputType()
export class UpdateUomInput extends PartialType(OmitType(CreateUomInput, ['dimensionId', 'baseUnitId'] as const)) {}
