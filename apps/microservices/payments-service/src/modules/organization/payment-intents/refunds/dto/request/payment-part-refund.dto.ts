import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class PaymentPartRefundLookupDto {
  @IsUUID()
  paymentIntentId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  referenceId: string;
}
