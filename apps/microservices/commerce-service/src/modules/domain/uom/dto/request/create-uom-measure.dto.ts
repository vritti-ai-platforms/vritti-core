import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsDefined, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { CreateOwnUomFieldsDto } from './create-uom.dto';

export class CreateUomMeasureDto {
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  // The unit every other one of the measure is sized in
  @IsDefined()
  @ValidateNested()
  @Type(() => CreateOwnUomFieldsDto)
  mainUnit: CreateOwnUomFieldsDto;
}
