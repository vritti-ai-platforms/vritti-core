import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsISO31661Alpha2, IsNotEmpty, IsOptional, IsString, IsUppercase, IsUUID, MaxLength } from 'class-validator';

export class CreateTransportDocumentRuleDto {
  // The country goods are sent from
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  // A region of that country with its own rule; none for the whole country
  @IsOptional()
  @IsUUID('7')
  jurisdictionId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentName: string;

  // Consignments worth this much or more travel with the document
  @IsCurrency()
  threshold: CurrencyAmountDto;
}
