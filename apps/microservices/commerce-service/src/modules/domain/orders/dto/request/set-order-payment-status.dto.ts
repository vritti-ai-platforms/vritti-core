import { IsIn, IsNotEmpty, IsUUID } from 'class-validator';
import type { OrderPaymentStatus } from '@/db/schema';
import { STAFF_PAYMENT_STATUSES } from '../../order-totals';

export class SetOrderPaymentStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(STAFF_PAYMENT_STATUSES)
  paymentStatus: OrderPaymentStatus;
}
