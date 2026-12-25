import { ApiProperty } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateDistributionChannelInternalDto {
  @ApiProperty({ description: 'Channel name', example: 'Wholesale' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: 'Channel code (unique per organization)', example: 'wholesale' })
  @IsString()
  @MaxLength(100)
  @IsCode()
  code: string;
}
