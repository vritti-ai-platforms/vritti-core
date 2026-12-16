import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UpdateTransportDocumentRuleDto {
  @ApiProperty({ description: 'The document a consignment travels with', example: 'E-way bill', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentName: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Consignments worth this much or more need the document' })
  @IsCurrency()
  threshold: CurrencyAmountDto;
}
