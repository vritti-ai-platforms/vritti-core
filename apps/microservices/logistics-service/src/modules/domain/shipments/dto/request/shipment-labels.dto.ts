import { IsObject, IsUUID } from 'class-validator';

export class ShipmentLabelsRequestDto {
  @IsUUID()
  shipmentId: string;

  @IsObject()
  credentials: Record<string, string>;
}
