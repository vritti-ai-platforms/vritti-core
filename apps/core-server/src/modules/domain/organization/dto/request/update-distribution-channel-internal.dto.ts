import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateDistributionChannelInternalDto {
  @ApiPropertyOptional({ example: 'Wholesale' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 'wholesale' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  code?: string;
}
