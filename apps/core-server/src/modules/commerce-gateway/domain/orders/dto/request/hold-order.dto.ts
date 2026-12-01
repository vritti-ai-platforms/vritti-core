import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class HoldOrderDto {
  @ApiProperty({ description: 'Why the order is paused', example: 'Address needs confirming with the customer' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
