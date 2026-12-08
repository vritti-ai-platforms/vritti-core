import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSupplierQuotationDto {
  @ApiProperty({ description: 'Supplier that quoted, enrolled in the purchasing organization' })
  @IsUUID('7')
  supplierId: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: "The supplier's quotation reference", example: 'SBD-Q-0411' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  quotationNumber: string;

  @ApiProperty({ description: 'Date on the quotation', example: '2026-11-01' })
  @IsDateString()
  quotationDate: string;

  @ApiPropertyOptional({
    description:
      'One of the currencies the purchasing organization orders from the supplier in, every line priced in it; its order currency when omitted',
    example: 'USD',
  })
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;

  @ApiProperty({ description: 'First day the quoted prices apply once posted', example: '2026-11-01' })
  @IsDateString()
  validFrom: string;

  @ApiPropertyOptional({ description: 'Last day the quoted prices apply; open-ended when empty', nullable: true })
  @IsOptional()
  @IsDateString()
  validTo?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'Internal note', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}
