import {
  type ReceiptDeliveryCompletion,
  ReceiptDeliveryCompletionValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsPositive, Min } from 'class-validator';

export class UpdateGoodsReceiptItemDto {
  @ApiPropertyOptional({ description: 'Quantity received — paid and free together — in the line unit' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  receivedQty?: number;

  @ApiPropertyOptional({ description: 'Part of the received quantity rejected on arrival' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  rejectedQuantity?: number;

  @ApiPropertyOptional({
    description:
      'Part of the received quantity lost or damaged on its way from another of our sites, written off on posting',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  writtenOffQuantity?: number;

  @ApiPropertyOptional({
    description:
      "Whether it completes the order line's delivery: AUTOMATIC once the line is received within its short delivery limit, COMPLETED whatever is still short, MORE_EXPECTED to keep it open",
    enum: ReceiptDeliveryCompletionValues,
  })
  @IsOptional()
  @IsIn(Object.values(ReceiptDeliveryCompletionValues))
  deliveryCompletion?: ReceiptDeliveryCompletion;
}
