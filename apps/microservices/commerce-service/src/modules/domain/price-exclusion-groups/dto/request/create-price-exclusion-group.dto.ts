import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export const MAX_EXCLUSION_GROUP_ELEMENTS = 50;

export class CreatePriceExclusionGroupDto {
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EXCLUSION_GROUP_ELEMENTS)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  priceElementIds: string[];
}
