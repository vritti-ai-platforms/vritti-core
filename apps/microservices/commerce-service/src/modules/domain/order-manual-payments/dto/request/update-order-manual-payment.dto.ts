import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { type OrderPaymentMethod, orderPaymentMethodEnum } from '@/db/schema';

export class UpdateOrderManualPaymentDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  paymentId: string;

  @IsCurrency()
  amount: CurrencyAmountDto;

  @IsIn(orderPaymentMethodEnum.enumValues)
  method: OrderPaymentMethod;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string | null;

  @IsDateString()
  paidAt: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
