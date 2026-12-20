import { IsUUID } from 'class-validator';

export class ReverseOutboundDeliveryDto {
  @IsUUID('7')
  deliveryId: string;

  // Where at the supplying site the stock goes back to
  @IsUUID('7')
  returnLocationId: string;
}
