import { IsUUID } from 'class-validator';

export class RefundPaymentIntentDto {
  @IsUUID()
  paymentIntentId: string;
}
