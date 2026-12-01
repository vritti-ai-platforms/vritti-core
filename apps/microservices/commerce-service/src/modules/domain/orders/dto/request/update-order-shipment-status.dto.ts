import { Type } from 'class-transformer';
import { IsArray, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type OrderShipmentStatus, orderShipmentStatusEnum } from '@/db/schema';
import { DamagedOrderPickDto } from './damaged-order-pick.dto';

export class UpdateOrderShipmentStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(orderShipmentStatusEnum.enumValues)
  shipmentStatus: OrderShipmentStatus;

  // The unverified picks to write off as damaged when this change ends the order's packing; the rest are freed
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamagedOrderPickDto)
  damagedPicks?: DamagedOrderPickDto[];

  // Where the packed order waits for its courier, when this change ends the packing of an order that is shipped
  @IsOptional()
  @IsUUID('7')
  shippingLocationId?: string;
}
