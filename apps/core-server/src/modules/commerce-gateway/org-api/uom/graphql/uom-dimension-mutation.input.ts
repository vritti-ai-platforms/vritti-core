import { Field, Float, InputType, PartialType } from '@nestjs/graphql';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsString, MaxLength, MinLength } from 'class-validator';
import { UOM_MEASURES } from '@/modules/commerce-gateway/domain/uom/dto/request/create-uom-dimension.dto';

// Mirror create-/update-uom-dimension.dto.ts so the resolver forwards an input straight to gateway.create/update.
@InputType()
export class CreateUomDimensionInput {
  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @IsCode()
  code: string;

  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @Field(() => String, { nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  description?: string | null;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  isPhysical?: boolean;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsIn(UOM_MEASURES)
  measure?: (typeof UOM_MEASURES)[number] | null;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @IsPositive()
  measureBaseSize?: number | null;
}

// All fields optional for a partial update (PartialType from @nestjs/graphql keeps the @Field metadata).
@InputType()
export class UpdateUomDimensionInput extends PartialType(CreateUomDimensionInput) {}
