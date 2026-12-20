import { IsNotEmpty, IsUUID } from 'class-validator';

export class CancelOutboundDeliveryShipmentDto {
  @IsUUID('7')
  @IsNotEmpty()
  deliveryId: string;

  @IsUUID()
  @IsNotEmpty()
  shipmentId: string;
}
