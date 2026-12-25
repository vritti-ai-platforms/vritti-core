import { ApiProperty } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsNotEmpty, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PriceSearchStepDto } from './price-search-step.dto';

export class CreatePriceSearchSequenceDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unique code within the organization', example: 'item-then-category' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Name', example: 'Item, then category' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ type: [PriceSearchStepDto], description: 'The places to look, most specific first' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => PriceSearchStepDto)
  steps: PriceSearchStepDto[];
}
