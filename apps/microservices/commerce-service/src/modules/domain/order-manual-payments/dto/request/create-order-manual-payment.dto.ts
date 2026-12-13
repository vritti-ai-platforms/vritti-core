import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { type OrderPaymentMethod, orderPaymentMethodEnum } from '@/db/schema';

export class CreateOrderManualPaymentDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsCurrency()
  amount: CurrencyAmountDto;

  @IsIn(orderPaymentMethodEnum.enumValues)
  method: OrderPaymentMethod;

  // The UPI or bank transaction id, the card slip number, or whatever else traces the payment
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

  // The user who recorded it, set by core from the session
  @IsUUID()
  createdBy: string;
}
