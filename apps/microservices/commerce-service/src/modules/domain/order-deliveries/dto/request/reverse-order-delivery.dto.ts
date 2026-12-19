import { IsUUID } from 'class-validator';

export class ReverseOrderDeliveryDto {
  @IsUUID('7')
  orderId: string;

  @IsUUID('7')
  orderDeliveryId: string;

  // Where at the supplying site the stock goes back to
  @IsUUID('7')
  returnLocationId: string;
}
