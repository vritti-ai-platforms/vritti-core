import { IsUUID } from 'class-validator';

export class ShipmentLabelsRequestDto {
  @IsUUID()
  shipmentId: string;
}
