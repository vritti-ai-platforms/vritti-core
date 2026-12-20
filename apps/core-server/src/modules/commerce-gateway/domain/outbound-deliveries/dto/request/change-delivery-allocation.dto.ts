import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ChangeDeliveryAllocationDto {
  @ApiProperty({ description: 'The quant to pick from instead: other stock of the same item at this store' })
  @IsUUID('7')
  @IsNotEmpty()
  quantId: string;

  @ApiPropertyOptional({ description: 'The unit to pick instead, for an item tracked by serial number' })
  @IsOptional()
  @IsUUID('7')
  serialId?: string;

  @ApiPropertyOptional({
    description: 'True when the stock picked before is damaged: it is written off as damaged rather than freed',
  })
  @IsOptional()
  @IsBoolean()
  damaged?: boolean;

  @ApiPropertyOptional({ description: 'What is wrong with the damaged stock', example: 'Dented box' })
  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(500)
  note?: string;
}
