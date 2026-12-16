import { IsUUID } from 'class-validator';

export class FindWebhookCheckDto {
  @IsUUID()
  id: string;

  @IsUUID()
  paymentIntentId: string;
}
