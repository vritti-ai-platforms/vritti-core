import { IsNotEmpty, IsNumberString, IsString, IsUUID, MaxLength } from 'class-validator';

export class RefundPaymentPartDto {
  @IsUUID()
  paymentIntentId: string;

  // What the part was paid for, such as one order of a checkout; each has at most one refund of the payment
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  referenceId: string;

  @IsNumberString({ no_symbols: true })
  amountMinor: string;
}
