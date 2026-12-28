import { Field, Float, InputType, Int } from '@nestjs/graphql';
import { IsIn, IsInt, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { UOM_SIZE_KINDS, type UomSizeKind } from '../../../domain/inventory-items/constants/uom-size-kinds';

// Mirror create-/update-inventory-item-uom-conversion.dto.ts so the resolver forwards an input straight to
// gateway.createUomConversion/updateUomConversion.
@InputType()
export class CreateInventoryItemUomConversionInput {
  @Field(() => String)
  @IsUUID('7')
  uomId: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  primaryUomQty: number;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  uomQty: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsIn(UOM_SIZE_KINDS)
  sizeKind?: UomSizeKind;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Up to 2 decimal places' })
  @Min(0)
  @Max(100)
  tolerancePercent?: number | null;
}

@InputType()
export class UpdateInventoryItemUomConversionInput {
  @Field(() => Int)
  @IsInt()
  @Min(1)
  primaryUomQty: number;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  uomQty: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsIn(UOM_SIZE_KINDS)
  sizeKind?: UomSizeKind;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Up to 2 decimal places' })
  @Min(0)
  @Max(100)
  tolerancePercent?: number | null;
}
