import { Field, ID, InputType, Int, OmitType, PartialType } from '@nestjs/graphql';
import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from '../../../domain/uom/dto/request/max-uom-qty';

// Mirrors create-/update-uom.dto.ts so the resolver forwards an input straight to gateway.create/update.
@InputType()
export class CreateUomInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  measure?: string;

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

  @Field(() => String, { nullable: true })
  @IsOptional()
  @Matches(/^[A-Z0-9]{2,3}$/, { message: 'Two or three letters or numbers' })
  unCode?: string;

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

  @Field(() => Int)
  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals: number;
}

// All fields optional for a partial update except a unit's measure and base, which stay as created.
@InputType()
export class UpdateUomInput extends PartialType(OmitType(CreateUomInput, ['measure', 'baseUnitId'] as const)) {}
