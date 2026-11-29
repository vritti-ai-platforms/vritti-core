import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdatePurchasingOrganizationInternalDto {
  @ApiPropertyOptional({ example: 'PVS Central Purchasing' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 'pvs-central' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  code?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
