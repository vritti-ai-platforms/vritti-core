import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsString, MaxLength, MinLength } from 'class-validator';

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
}
