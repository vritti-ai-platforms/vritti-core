import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierItemTableRowResponseDto } from './supplier-item-table-row-response.dto';

export class SupplierItemTableResponseDto extends TableResponseDto<SupplierItemTableRowResponseDto> {
  @ApiProperty({ type: [SupplierItemTableRowResponseDto] })
  declare result: SupplierItemTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
