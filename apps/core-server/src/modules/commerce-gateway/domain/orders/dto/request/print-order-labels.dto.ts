import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const PRINT_ORDER_LABELS_LIMIT = 50;

export class PrintOrderLabelsDto {
  @ApiProperty({
    type: [String],
    description:
      'The orders whose labels are printed, in the order given; refused whole unless every one has a booked courier that gives a label for each of its packages',
    maxItems: PRINT_ORDER_LABELS_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Select the orders to print labels for.' })
  @ArrayMaxSize(PRINT_ORDER_LABELS_LIMIT, {
    message: `Print labels for at most ${PRINT_ORDER_LABELS_LIMIT} orders at a time.`,
  })
  @ArrayUnique()
  @IsUUID('7', { each: true })
  orderIds: string[];
}
