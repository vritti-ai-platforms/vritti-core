import { ApiProperty } from '@nestjs/swagger';

export class StockTransferPlanItemResponseDto {
  @ApiProperty({ description: 'Inventory item ID' })
  id: string;

  @ApiProperty({ example: 'Paracetamol 500mg' })
  name: string;

  @ApiProperty({ example: 'para-500' })
  sku: string;

  @ApiProperty({ description: "The item's stock unit", example: 'tab' })
  stockUomSymbol: string;

  @ApiProperty({ description: 'Whether the stock unit takes parts of a unit' })
  allowDecimal: boolean;
}
