import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreatePurchasingOrganizationInternalDto {
  @ApiProperty({ description: 'Purchasing organization name', example: 'PVS Central Purchasing' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: 'Purchasing organization code (unique per organization)', example: 'pvs-central' })
  @IsString()
  @MaxLength(100)
  @IsCode()
  code: string;

  @ApiPropertyOptional({ description: 'Sort order in the org-structure graph (lower sorts first)', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
