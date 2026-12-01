import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, MaxLength } from 'class-validator';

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
}
