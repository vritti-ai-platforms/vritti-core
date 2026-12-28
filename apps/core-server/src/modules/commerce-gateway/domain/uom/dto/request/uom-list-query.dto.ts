import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UomListQueryDto {
  @ApiPropertyOptional({
    description: 'The measure whose units are listed, by its key; leave it out for the packing units',
    example: 'WEIGHT',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  measure?: string;
}
