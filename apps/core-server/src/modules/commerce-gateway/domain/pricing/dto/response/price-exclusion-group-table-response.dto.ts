import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PriceExclusionGroupResponseDto } from './price-exclusion-group-response.dto';

export class PriceExclusionGroupTableResponseDto extends TableResponseDto<PriceExclusionGroupResponseDto> {
  @ApiProperty({ type: [PriceExclusionGroupResponseDto] })
  declare result: PriceExclusionGroupResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
