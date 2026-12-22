import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectPurchaseDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Why the purchase goes back to its site', example: 'Paracetamol quantity is too high.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}
