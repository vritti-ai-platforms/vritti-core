import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { STAFF_PAYMENT_STATUSES, type StaffPaymentStatusValue } from '../../order-statuses';

export class SetOrderPaymentStatusDto {
  @ApiProperty({ description: "Where the order's money stands", enum: STAFF_PAYMENT_STATUSES, example: 'PAID' })
  @IsIn(STAFF_PAYMENT_STATUSES)
  paymentStatus: StaffPaymentStatusValue;
}
