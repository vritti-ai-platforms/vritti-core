import { BatchSizeResponseDto } from '@commerce/uom/dto/response/batch-size-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StockAdjustmentLotDisplayResponseDto } from './stock-adjustment-lot-response.dto';

export class StockAdjustmentLotDetailResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() stockAdjustmentId: string;
  @ApiProperty() lotNumber: string;
  @ApiPropertyOptional({ nullable: true }) manufacturingDate: string | null;
  @ApiPropertyOptional({ nullable: true }) expiryDate: string | null;
  @ApiPropertyOptional({
    type: () => BatchSizeResponseDto,
    description: 'What the batch was measured at; null for an item whose sizes are all fixed',
    nullable: true,
  })
  size: BatchSizeResponseDto | null;
  @ApiPropertyOptional({ nullable: true, description: 'Set after publish' })
  resolvedLotId: string | null;
  @ApiProperty() linesCount: number;
  @ApiProperty() totalQuantity: number;
  @ApiProperty({ type: [String], description: 'Line ids under this lot, ordered by createdAt' })
  lineIds: string[];
  @ApiProperty() createdAt: string;

  @ApiProperty({
    type: StockAdjustmentLotDisplayResponseDto,
    description: "These quantities in the item's display unit",
  })
  display: StockAdjustmentLotDisplayResponseDto;
}
