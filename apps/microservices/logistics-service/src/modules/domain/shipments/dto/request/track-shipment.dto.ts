import { IsObject, IsUUID } from 'class-validator';

export class TrackShipmentDto {
  @IsUUID()
  shipmentId: string;

  @IsObject()
  credentials: Record<string, string>;
}
