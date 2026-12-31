import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsDefined, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { CreateOwnUomFieldsDto } from './create-uom.dto';

export class CreateUomMeasureDto {
  @Trim({ nullify: false })
  @ApiProperty({
    description: 'What the units measure, for a measure the standard list does not have',
    example: 'Hardness',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({
    description: 'The unit every other one of the measure is sized in',
    type: () => CreateOwnUomFieldsDto,
    example: { name: 'Shore', symbol: 'Sh', decimals: 0 },
  })
  @IsDefined()
  @ValidateNested()
  @Type(() => CreateOwnUomFieldsDto)
  mainUnit: CreateOwnUomFieldsDto;
}
