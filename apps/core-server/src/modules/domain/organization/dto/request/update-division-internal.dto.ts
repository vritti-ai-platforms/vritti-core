import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateDivisionInternalDto {
  @ApiPropertyOptional({ example: 'Medicines' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 'medicines' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  code?: string;
}
