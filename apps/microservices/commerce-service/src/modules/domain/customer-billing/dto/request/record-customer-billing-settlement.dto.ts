import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { type SettlementMethod, SettlementMethodValues } from '@/db/schema';

export class RecordCustomerBillingSettlementDto {
  // The invoice another of our companies owes
  @IsUUID('7')
  id: string;

  @Type(() => CurrencyAmountDto)
  @IsCurrency()
  amount: CurrencyAmountDto;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'paymentDate must be YYYY-MM-DD' })
  paymentDate: string;

  @IsIn(Object.values(SettlementMethodValues))
  method: SettlementMethod;

  // The bank transfer's reference, or the netting's
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  reference?: string | null;
}
