import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class UpdatePriceListDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Name', example: 'City outlets' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;
}
