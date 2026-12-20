import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const OUTBOUND_DELIVERIES_LABELS_LIMIT = 50;

export class FindOutboundDeliveriesLabelsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(OUTBOUND_DELIVERIES_LABELS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  deliveryIds: string[];
}
