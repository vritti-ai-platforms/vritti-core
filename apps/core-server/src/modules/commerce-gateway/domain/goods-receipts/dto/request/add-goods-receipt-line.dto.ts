import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsUUID, Min, ValidateIf } from 'class-validator';

export class AddGoodsReceiptLineDto {
  @ApiPropertyOptional({
    description: 'Goods-receipt lot id (required for tracking=lot/serial; null for tracking=quantity).',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  @ApiProperty({ description: 'Storage location id where the inventory will land.' })
  @IsUUID('7')
  locationId: string;

  @ApiPropertyOptional({
    description:
      'Quantity received for this line, required unless pieces are given. For tracking=serial, pass 0 — quantity grows as serials are added.',
  })
  @ValidateIf((dto: AddGoodsReceiptLineDto) => dto.pieces === undefined)
  @IsNumber()
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional({
    description: 'How many whole pieces, for an item counted in pieces of its own weight and entered in another unit',
    type: Number,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  pieces?: number;
}
