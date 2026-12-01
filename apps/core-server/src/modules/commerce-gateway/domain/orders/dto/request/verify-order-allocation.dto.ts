import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class VerifyOrderAllocationDto {
  @ApiPropertyOptional({
    description: 'The serial number, lot number or SKU read off the picked stock. Given when the pick is not named',
    example: 'SN0002',
  })
  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(100)
  code?: string;

  @ApiPropertyOptional({
    description: 'The pick to mark verified without a code. Refused for a unit tracked by serial number',
  })
  @IsOptional()
  @IsUUID('7')
  allocationId?: string;
}
