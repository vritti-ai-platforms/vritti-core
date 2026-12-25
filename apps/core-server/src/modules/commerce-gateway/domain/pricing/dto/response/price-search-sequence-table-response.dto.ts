import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PriceSearchSequenceResponseDto } from './price-search-sequence-response.dto';

export class PriceSearchSequenceTableResponseDto extends TableResponseDto<PriceSearchSequenceResponseDto> {
  @ApiProperty({ type: [PriceSearchSequenceResponseDto] })
  declare result: PriceSearchSequenceResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
