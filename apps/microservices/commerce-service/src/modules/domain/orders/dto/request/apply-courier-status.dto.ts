import { IsIn, IsNotEmpty, IsUUID } from 'class-validator';
import { type OrderShipmentStatus, orderShipmentStatusEnum } from '@/db/schema';

// Where the courier says the order's parcel now stands
export class ApplyCourierStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(orderShipmentStatusEnum.enumValues)
  shipmentStatus: OrderShipmentStatus;
}
