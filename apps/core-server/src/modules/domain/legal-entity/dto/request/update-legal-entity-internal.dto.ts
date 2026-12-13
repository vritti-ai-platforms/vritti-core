import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCountry, Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TaxRegimeValues } from '@/db/schema';

export class UpdateLegalEntityInternalDto {
  @ApiPropertyOptional({ example: 'acme-india' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  code?: string;

  @ApiPropertyOptional({ description: 'Trade name of the legal entity', example: 'Acme Pharma' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({
    description: "Registered legal name, kept on the legal entity's commerce party",
    example: 'Acme Pharma Private Limited',
  })
  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  legalName?: string;

  @ApiPropertyOptional({ description: 'Country (ISO 3166-1 alpha-2)', example: 'IN' })
  @IsOptional()
  @IsString()
  @IsCountry()
  country?: string;

  @ApiPropertyOptional({ description: 'Base currency (ISO 4217)', example: 'INR' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currencyCode?: string;

  @ApiPropertyOptional({ enum: ['GST', 'VAT', 'SALES_TAX', 'NONE'], example: 'GST' })
  @IsOptional()
  @IsEnum(TaxRegimeValues)
  taxRegime?: string;

  @ApiPropertyOptional({ example: 'AAACA1234F' })
  @IsOptional()
  @IsString()
  taxId?: string;

  @ApiPropertyOptional({ description: 'Fiscal year start month (1-12)', example: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  fiscalYearStart?: number;

  @ApiPropertyOptional({ description: 'Parent legal entity ID (subsidiary)', example: 'uuid-here' })
  @IsOptional()
  @IsUUID('7')
  parentId?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Sort order in the org-structure graph (lower sorts first)', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
