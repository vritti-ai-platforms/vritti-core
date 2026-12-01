import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PurchasingGroupResponseDto } from './purchasing-group-response.dto';

export class PurchasingGroupTableResponseDto extends TableResponseDto<PurchasingGroupResponseDto> {
  @ApiProperty({ type: [PurchasingGroupResponseDto] })
  declare result: PurchasingGroupResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
