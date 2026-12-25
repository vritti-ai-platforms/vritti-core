import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PriceSearchStepInputDto } from './price-search-step-input.dto';

export class UpdatePriceSearchSequenceDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => PriceSearchStepInputDto)
  steps: PriceSearchStepInputDto[];
}
