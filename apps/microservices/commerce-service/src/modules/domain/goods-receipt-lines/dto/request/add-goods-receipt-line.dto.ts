import { IsInt, IsNumber, IsOptional, IsUUID, Min, ValidateIf } from 'class-validator';

export class AddGoodsReceiptLineDto {
  @IsUUID('7')
  goodsReceiptId: string;

  @IsUUID('7')
  itemId: string;

  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  @IsUUID('7')
  locationId: string;

  @ValidateIf((dto: AddGoodsReceiptLineDto) => dto.pieces === undefined)
  @IsNumber()
  @Min(0)
  quantity?: number;

  // Whole pieces, for an item counted in pieces of its own weight and ordered in another unit; they make the quantity
  @IsOptional()
  @IsInt()
  @Min(1)
  pieces?: number;
}
