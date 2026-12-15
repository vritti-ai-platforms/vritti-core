import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { EWayBillThresholdResponseDto } from './e-way-bill-threshold-response.dto';

export class EWayBillThresholdTableResponseDto extends TableResponseDto<EWayBillThresholdResponseDto> {
  @ApiProperty({ type: [EWayBillThresholdResponseDto] })
  declare result: EWayBillThresholdResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
