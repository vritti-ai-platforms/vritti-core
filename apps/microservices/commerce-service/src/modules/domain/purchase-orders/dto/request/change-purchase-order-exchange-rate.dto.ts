import { Type } from 'class-transformer';
import { IsUUID, ValidateNested } from 'class-validator';
import { ExchangeRatioDto } from '@/db/schema';

export class ChangePurchaseOrderExchangeRateDto {
  @IsUUID('7')
  id: string;

  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate: ExchangeRatioDto;
}
