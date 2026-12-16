import { IsNotEmpty, IsUUID } from 'class-validator';

export class FindOrderShipmentDto {
  @IsUUID('7')
  @IsNotEmpty()
  orderId: string;

  @IsUUID()
  @IsNotEmpty()
  shipmentId: string;
}
