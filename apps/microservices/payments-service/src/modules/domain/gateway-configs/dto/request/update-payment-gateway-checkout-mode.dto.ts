import { IsEnum, IsUUID } from 'class-validator';
import { type PaymentCheckoutMode, PaymentCheckoutModeValues } from '@/db/schema';

export class UpdatePaymentGatewayCheckoutModeDto {
  @IsUUID()
  id: string;

  @IsEnum(PaymentCheckoutModeValues)
  checkoutMode: PaymentCheckoutMode;
}
