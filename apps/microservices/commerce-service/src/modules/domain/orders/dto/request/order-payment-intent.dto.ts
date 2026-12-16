import { IsUUID } from 'class-validator';

export class OrderPaymentIntentDto {
  @IsUUID()
  id: string;

  @IsUUID()
  paymentIntentId: string;
}
