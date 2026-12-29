import { IsIn, IsNumber, IsOptional, IsPositive, IsUUID, Min } from 'class-validator';
import { type ReceiptDeliveryCompletion, ReceiptDeliveryCompletionValues } from '@/db/schema';

export class UpdateGoodsReceiptItemDto {
  @IsUUID('7')
  goodsReceiptId: string;

  @IsUUID('7')
  itemId: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  receivedQty?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  rejectedQuantity?: number;

  // Lost or damaged on its way from another of our sites, written off when the receipt is posted
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  writtenOffQuantity?: number;

  // Whether it completes the order line's delivery: by the line's short delivery tolerance unless said
  @IsOptional()
  @IsIn(Object.values(ReceiptDeliveryCompletionValues))
  deliveryCompletion?: ReceiptDeliveryCompletion;
}
