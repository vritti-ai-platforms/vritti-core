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
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from '@/db/schema';

export class UpdateUomDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name?: string;

  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol?: string;

  @IsOptional()
  @Matches(/^[A-Z0-9]{2,3}$/, { message: 'Two or three letters or numbers' })
  unCode?: string | null;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals?: number;
}
