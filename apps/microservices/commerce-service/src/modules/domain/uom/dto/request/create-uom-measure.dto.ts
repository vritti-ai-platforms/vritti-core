import { Trim } from '@vritti/api-sdk/decorators';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUomMeasureDto {
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;
}
