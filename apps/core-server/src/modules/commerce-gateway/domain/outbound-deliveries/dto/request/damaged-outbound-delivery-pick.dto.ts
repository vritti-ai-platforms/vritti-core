import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class DamagedOutboundDeliveryPickDto {
  @ApiProperty({ description: 'The unverified pick whose stock is damaged' })
  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;

  @ApiPropertyOptional({ description: 'What is wrong with the stock', example: 'Dented box' })
  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(500)
  note?: string;
}
