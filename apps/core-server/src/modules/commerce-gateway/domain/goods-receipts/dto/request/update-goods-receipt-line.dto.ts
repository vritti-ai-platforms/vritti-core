import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class UpdateGoodsReceiptLineDto {
  @ApiPropertyOptional({ description: 'Goods-receipt lot id', nullable: true })
  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  @ApiPropertyOptional({ description: 'Storage location id' })
  @IsOptional()
  @IsUUID('7')
  locationId?: string;

  @ApiPropertyOptional({ description: 'Line quantity' })
  @IsOptional()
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
