import { IsInt, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class UpdateGoodsReceiptLineDto {
  @IsUUID('7')
  goodsReceiptId: string;

  @IsUUID('7')
  itemId: string;

  @IsUUID('7')
  lineId: string;

  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  @IsOptional()
  @IsUUID('7')
  locationId?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  // Whole pieces, for an item counted in pieces of its own weight and ordered in another unit; they make the quantity
  @IsOptional()
  @IsInt()
  @Min(1)
  pieces?: number;
}
