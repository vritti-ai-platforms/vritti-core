import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateSupplierDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Supplier code, unique in the organization', example: 'sup-001' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  code?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Additional notes', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @ApiPropertyOptional({
    description: 'Whether it may bill the freight of any order, not for a site of ours',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isCarrier?: boolean;

  @ApiPropertyOptional({
    description: 'Whether it may bill the customs of any order, not for a site of ours',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isCustomsAgent?: boolean;

  @ApiPropertyOptional({
    description: 'Whether it may bill the insurance of an import, not for a site of ours',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isInsurer?: boolean;
}
