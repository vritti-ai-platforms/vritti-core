import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdatePriceElementDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Name', example: 'Trade discount' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({
    description: 'Search sequence its records are looked up with; required when the source is RECORD',
  })
  @IsOptional()
  @IsUUID('7')
  priceSearchSequenceId?: string;
}
