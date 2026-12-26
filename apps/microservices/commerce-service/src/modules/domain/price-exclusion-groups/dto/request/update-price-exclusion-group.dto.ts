import { Trim } from '@vritti/api-sdk/decorators';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MAX_EXCLUSION_GROUP_ELEMENTS } from './create-price-exclusion-group.dto';

export class UpdatePriceExclusionGroupDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EXCLUSION_GROUP_ELEMENTS)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  priceElementIds: string[];
}
