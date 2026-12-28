import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PurchaseOrderTableRowResponseDto } from './purchase-order-table-row-response.dto';

export class PurchaseOrderTableResponseDto extends TableResponseDto<PurchaseOrderTableRowResponseDto> {
  @ApiProperty({ type: [PurchaseOrderTableRowResponseDto] })
  declare result: PurchaseOrderTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
