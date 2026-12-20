import { IsNotEmpty, IsUUID } from 'class-validator';

export class FindOutboundDeliveryShipmentDto {
  @IsUUID('7')
  @IsNotEmpty()
  deliveryId: string;

  @IsUUID()
  @IsNotEmpty()
  shipmentId: string;
}
