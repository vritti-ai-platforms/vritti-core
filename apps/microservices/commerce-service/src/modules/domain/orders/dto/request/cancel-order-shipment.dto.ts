import { IsNotEmpty, IsUUID } from 'class-validator';

export class CancelOrderShipmentDto {
  @IsUUID('7')
  @IsNotEmpty()
  orderId: string;

  @IsUUID()
  @IsNotEmpty()
  shipmentId: string;
}
