import { ApiProperty } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateDivisionInternalDto {
  @ApiProperty({ description: 'Division name', example: 'Medicines' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: 'Division code (unique per organization)', example: 'medicines' })
  @IsString()
  @MaxLength(100)
  @IsCode()
  code: string;
}
