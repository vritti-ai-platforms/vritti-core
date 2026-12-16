import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateTransportDocumentRuleDto {
  @IsUUID('7')
  id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentName: string;

  @IsCurrency()
  threshold: CurrencyAmountDto;
}
