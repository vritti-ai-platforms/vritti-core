import { IsUUID } from 'class-validator';

export class TrackShipmentDto {
  @IsUUID()
  shipmentId: string;
}
