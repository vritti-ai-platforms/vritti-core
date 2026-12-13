import { IsNotEmpty, IsUUID } from 'class-validator';

export class DeleteOrderManualPaymentDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  paymentId: string;
}
