import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class GoodsReceiptLotSizeResponseDto {
  @ApiProperty({ description: "The item's unit that varies by batch" }) uomId: string;
  @ApiProperty({ description: 'How much of that unit was measured' }) uomQty: number;
  @ApiProperty({ description: "What it comes to in the item's stock unit" }) primaryUomQty: number;
}

export class GoodsReceiptLotResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() goodsReceiptItemId: string;
  @ApiProperty() lotNumber: string;
  @ApiPropertyOptional({ nullable: true }) manufacturingDate: string | null;
  @ApiProperty() expiryDate: string;
  @ApiPropertyOptional({ nullable: true, description: 'Set after posting' })
  resolvedLotId: string | null;
  @ApiPropertyOptional({ type: () => CurrencyAmountDto, nullable: true }) mrp: CurrencyAmountDto | null;
  @ApiPropertyOptional({
    type: () => GoodsReceiptLotSizeResponseDto,
    description: 'What the batch was measured at; null for an item whose sizes are all fixed',
    nullable: true,
  })
  size: GoodsReceiptLotSizeResponseDto | null;
  @ApiProperty() linesCount: number;
  @ApiProperty() totalQuantity: number;
  @ApiProperty() createdAt: string;
}
