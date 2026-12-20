import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const PRINT_OUTBOUND_DELIVERY_LABELS_LIMIT = 50;

export class PrintOutboundDeliveryLabelsDto {
  @ApiProperty({
    type: [String],
    description:
      'The deliveries whose labels are printed, in the order given; refused whole unless every one has a booked courier that gives a label for each of its packages',
    maxItems: PRINT_OUTBOUND_DELIVERY_LABELS_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Select the deliveries to print labels for.' })
  @ArrayMaxSize(PRINT_OUTBOUND_DELIVERY_LABELS_LIMIT, {
    message: `Print labels for at most ${PRINT_OUTBOUND_DELIVERY_LABELS_LIMIT} deliveries at a time.`,
  })
  @ArrayUnique()
  @IsUUID('7', { each: true })
  deliveryIds: string[];
}
