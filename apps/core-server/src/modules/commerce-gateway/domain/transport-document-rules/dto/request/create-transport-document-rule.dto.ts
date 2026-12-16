import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsISO31661Alpha2, IsNotEmpty, IsOptional, IsString, IsUppercase, IsUUID, MaxLength } from 'class-validator';

export class CreateTransportDocumentRuleDto {
  @ApiProperty({ description: 'The country goods are sent from (ISO 3166-1 alpha-2)', example: 'IN' })
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @ApiPropertyOptional({
    description: 'A region (tax jurisdiction) of that country with its own rule; leave out for the whole country',
  })
  @IsOptional()
  @IsUUID('7')
  jurisdictionId?: string;

  @ApiProperty({ description: 'The document a consignment travels with', example: 'E-way bill', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentName: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Consignments worth this much or more need the document' })
  @IsCurrency()
  threshold: CurrencyAmountDto;
}
