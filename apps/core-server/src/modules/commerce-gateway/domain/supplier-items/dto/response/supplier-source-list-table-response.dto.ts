import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierSourceListRowResponseDto } from './supplier-source-list-row-response.dto';

export class SupplierSourceListTableResponseDto extends TableResponseDto<SupplierSourceListRowResponseDto> {
  @ApiProperty({ type: [SupplierSourceListRowResponseDto] })
  declare result: SupplierSourceListRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
