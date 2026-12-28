import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { LePurchaseOrderTableRowResponseDto } from './le-purchase-order-table-row-response.dto';

export class LePurchaseOrderTableResponseDto extends TableResponseDto<LePurchaseOrderTableRowResponseDto> {
  @ApiProperty({ type: [LePurchaseOrderTableRowResponseDto] })
  declare result: LePurchaseOrderTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
